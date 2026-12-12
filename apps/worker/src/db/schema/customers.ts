import { sql } from 'drizzle-orm'
import { check, index, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core'
import { apiTokens } from './api-tokens'
import { bare, cancelInfo, isInteger, isNonNegativeInteger, isPositiveInteger } from './checks'
import { stores } from './stores'
import { users } from './users'

/** Khách hàng dùng chung tất cả cửa hàng. */
export const customers = sqliteTable(
  'customers',
  {
    id: text('id').primaryKey(),
    code: text('code').notNull().unique(),
    name: text('name').notNull(),
    /** Tên bỏ dấu, chữ thường: để tìm và sắp xếp. */
    nameUnaccent: text('name_unaccent').notNull().default(''),
    /** Không bắt buộc, nhưng khách phải có số mới được ghi nợ (service bán hàng kiểm tra). */
    phone: text('phone'),
    address: text('address'),
    groupName: text('group_name'),
    debtLimit: integer('debt_limit').notNull().default(0),
    /** R11: bản lưu nhanh của tổng `customer_debt_ledger.amount`, cập nhật cùng batch. */
    debtBalance: integer('debt_balance').notNull().default(0),
    note: text('note').notNull().default(''),
    createdAt: integer('created_at').notNull(),
  },
  (table) => [
    uniqueIndex('customers_phone').on(table.phone),
    index('customers_by_name').on(table.nameUnaccent, table.id),
    // Tổng nợ phải thu ở màn Tổng quan chỉ đọc khách đang nợ.
    index('customers_in_debt')
      .on(table.debtBalance)
      .where(sql`${bare(table.debtBalance)} > 0`),
    // Khách không có số điện thoại lưu NULL: chuỗi rỗng sẽ đụng UNIQUE.
    check('customers_phone_not_empty', sql`${bare(table.phone)} <> ''`),
    isNonNegativeInteger('customers_debt_limit_valid', table.debtLimit),
    isInteger('customers_debt_balance_integer', table.debtBalance),
  ],
)

/** Phiếu thu nợ. Đã lưu thì không sửa; sai thì huỷ (R5). */
export const debtPayments = sqliteTable(
  'debt_payments',
  {
    id: text('id').primaryKey(),
    /** R8: số chứng từ do `buildDocNumber` sinh trong cùng batch. */
    docNo: text('doc_no').notNull().unique(),
    customerId: text('customer_id')
      .notNull()
      .references(() => customers.id),
    /** Cửa hàng thu tiền, có thể khác nơi phát sinh nợ (R11). */
    storeId: text('store_id')
      .notNull()
      .references(() => stores.id),
    amount: integer('amount').notNull(),
    method: text('method', { enum: ['CASH', 'TRANSFER'] }).notNull(),
    note: text('note'),
    status: text('status', { enum: ['DONE', 'CANCELLED'] }).notNull(),
    createdBy: text('created_by')
      .notNull()
      .references(() => users.id),
    createdAt: integer('created_at').notNull(),
    cancelledBy: text('cancelled_by').references(() => users.id),
    cancelledAt: integer('cancelled_at'),
    /** R14: API token đã tạo chứng từ; NULL = tạo trên web. */
    apiTokenId: text('api_token_id').references(() => apiTokens.id),
  },
  (table) => [
    isPositiveInteger('debt_payments_amount_valid', table.amount),
    check('debt_payments_method_valid', sql`${bare(table.method)} IN ('CASH', 'TRANSFER')`),
    check('debt_payments_status_valid', sql`${bare(table.status)} IN ('DONE', 'CANCELLED')`),
    cancelInfo('debt_payments_cancel_info', table),
    index('debt_payments_by_store').on(table.storeId, table.createdAt, table.id),
  ],
)

/** F8: phiếu điều chỉnh công nợ (xoá nợ, sửa sai). Chỉ thêm; sai thì lập phiếu ngược lại (R5). */
export const debtAdjustments = sqliteTable(
  'debt_adjustments',
  {
    /** R13: UUID v7 do trình duyệt sinh. */
    id: text('id').primaryKey(),
    customerId: text('customer_id')
      .notNull()
      .references(() => customers.id),
    storeId: text('store_id')
      .notNull()
      .references(() => stores.id),
    /** Dương là tăng nợ, âm là giảm nợ. */
    amount: integer('amount').notNull(),
    reason: text('reason').notNull(),
    createdBy: text('created_by')
      .notNull()
      .references(() => users.id),
    createdAt: integer('created_at').notNull(),
  },
  (table) => [
    check(
      'debt_adjustments_amount_valid',
      sql`typeof(${bare(table.amount)}) = 'integer' AND ${bare(table.amount)} <> 0`,
    ),
    check('debt_adjustments_reason_not_empty', sql`${bare(table.reason)} <> ''`),
  ],
)

/** Sổ công nợ (R11). Chỉ thêm, không sửa. */
export const customerDebtLedger = sqliteTable(
  'customer_debt_ledger',
  {
    id: text('id').primaryKey(),
    customerId: text('customer_id')
      .notNull()
      .references(() => customers.id),
    storeId: text('store_id')
      .notNull()
      .references(() => stores.id),
    /** Dương là ghi nợ, âm là thu nợ. */
    amount: integer('amount').notNull(),
    balanceAfter: integer('balance_after').notNull(),
    refType: text('ref_type', { enum: ['INVOICE', 'PAYMENT', 'ADJUSTMENT'] }).notNull(),
    /** Không có khoá ngoại: trỏ tới bảng khác nhau tuỳ `ref_type`. */
    refId: text('ref_id').notNull(),
    createdBy: text('created_by')
      .notNull()
      .references(() => users.id),
    createdAt: integer('created_at').notNull(),
  },
  (table) => [
    index('customer_debt_ledger_by_customer').on(table.customerId, table.createdAt),
    // Báo cáo công nợ đọc bút toán của một kỳ theo từng cửa hàng.
    index('customer_debt_ledger_by_store').on(table.storeId, table.createdAt),
    check(
      'customer_debt_ledger_amount_valid',
      sql`typeof(${bare(table.amount)}) = 'integer' AND ${bare(table.amount)} <> 0`,
    ),
    isInteger('customer_debt_ledger_balance_integer', table.balanceAfter),
    check(
      'customer_debt_ledger_ref_type_valid',
      sql`${bare(table.refType)} IN ('INVOICE', 'PAYMENT', 'ADJUSTMENT')`,
    ),
  ],
)
