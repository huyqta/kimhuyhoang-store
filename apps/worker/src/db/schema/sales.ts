import { sql } from 'drizzle-orm'
import {
  type AnySQLiteColumn,
  check,
  index,
  integer,
  primaryKey,
  sqliteTable,
  text,
} from 'drizzle-orm/sqlite-core'
import { apiTokens } from './api-tokens'
import { products } from './catalog'
import { bare, cancelInfo, isNonNegativeInteger, isPositiveInteger } from './checks'
import { customers, debtAdjustments, debtPayments } from './customers'
import { stores, warehouses } from './stores'
import { users } from './users'

/** Hoá đơn bán và phiếu trả. Đã lưu thì không sửa; sai thì huỷ (R5). */
export const invoices = sqliteTable(
  'invoices',
  {
    /** R13: UUID v7 do trình duyệt sinh. */
    id: text('id').primaryKey(),
    /** R8: số chứng từ do `buildDocNumber` sinh trong cùng batch. */
    invoiceNo: text('invoice_no').notNull().unique(),
    storeId: text('store_id')
      .notNull()
      .references(() => stores.id),
    warehouseId: text('warehouse_id')
      .notNull()
      .references(() => warehouses.id),
    type: text('type', { enum: ['SALE', 'RETURN'] }).notNull(),
    /** Chỉ có ở phiếu trả. */
    originalInvoiceId: text('original_invoice_id').references((): AnySQLiteColumn => invoices.id),
    /** NULL = khách lẻ. */
    customerId: text('customer_id').references(() => customers.id),
    subtotal: integer('subtotal').notNull(),
    discount: integer('discount').notNull().default(0),
    total: integer('total').notNull(),
    /** Tiền thực thu (đã trừ tiền thừa); ở phiếu trả là tiền hoàn lại. */
    paidCash: integer('paid_cash').notNull().default(0),
    paidTransfer: integer('paid_transfer').notNull().default(0),
    /** Phần ghi nợ; ở phiếu trả là phần trừ vào nợ. */
    debtAmount: integer('debt_amount').notNull().default(0),
    status: text('status', { enum: ['DONE', 'CANCELLED'] }).notNull(),
    /** Thời điểm bán do người nhập chọn ngày; `created_at` là lúc nhập vào hệ thống. */
    soldAt: integer('sold_at').notNull().default(0),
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
    index('invoices_by_store').on(table.storeId, table.createdAt, table.id),
    // F6: lịch sử bán hàng lọc và sắp theo ngày bán (ADR 0008).
    index('invoices_by_store_sold_at').on(table.storeId, table.soldAt, table.id),
    // F5: các phiếu trả của một hoá đơn.
    index('invoices_by_original')
      .on(table.originalInvoiceId)
      .where(sql`${bare(table.originalInvoiceId)} IS NOT NULL`),
    // F8: hoá đơn ghi nợ của một khách, cũ nhất trước.
    index('invoices_debt_by_customer')
      .on(table.customerId, table.soldAt, table.createdAt, table.id)
      .where(sql`${bare(table.debtAmount)} > 0`),
    check('invoices_type_valid', sql`${bare(table.type)} IN ('SALE', 'RETURN')`),
    check('invoices_status_valid', sql`${bare(table.status)} IN ('DONE', 'CANCELLED')`),
    check(
      'invoices_return_has_original',
      sql`(${bare(table.type)} = 'RETURN' AND ${bare(table.originalInvoiceId)} IS NOT NULL AND ${bare(table.originalInvoiceId)} <> ${bare(table.id)})
        OR (${bare(table.type)} = 'SALE' AND ${bare(table.originalInvoiceId)} IS NULL)`,
    ),
    isNonNegativeInteger('invoices_subtotal_valid', table.subtotal),
    isNonNegativeInteger('invoices_discount_valid', table.discount),
    isNonNegativeInteger('invoices_total_valid', table.total),
    isNonNegativeInteger('invoices_paid_cash_valid', table.paidCash),
    isNonNegativeInteger('invoices_paid_transfer_valid', table.paidTransfer),
    isNonNegativeInteger('invoices_debt_amount_valid', table.debtAmount),
    check(
      'invoices_total_matches',
      sql`${bare(table.total)} = ${bare(table.subtotal)} - ${bare(table.discount)}`,
    ),
    check(
      'invoices_payment_matches',
      sql`${bare(table.paidCash)} + ${bare(table.paidTransfer)} + ${bare(table.debtAmount)} = ${bare(table.total)}`,
    ),
    // R11: không ghi nợ cho khách lẻ.
    check(
      'invoices_debt_needs_customer',
      sql`${bare(table.debtAmount)} = 0 OR ${bare(table.customerId)} IS NOT NULL`,
    ),
    cancelInfo('invoices_cancel_info', table),
  ],
)

/** F8: tiền của một phiếu thu trừ vào từng hoá đơn. Chỉ thêm; phiếu bị huỷ thì không còn tính. */
export const debtPaymentAllocations = sqliteTable(
  'debt_payment_allocations',
  {
    paymentId: text('payment_id')
      .notNull()
      .references(() => debtPayments.id),
    invoiceId: text('invoice_id')
      .notNull()
      .references(() => invoices.id),
    amount: integer('amount').notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.paymentId, table.invoiceId] }),
    index('debt_payment_allocations_by_invoice').on(table.invoiceId),
    isPositiveInteger('debt_payment_allocations_amount_valid', table.amount),
  ],
)

/** F8: phần của phiếu điều chỉnh giảm trừ vào từng hoá đơn, để hoá đơn đó không còn bị tính nợ. */
export const debtAdjustmentAllocations = sqliteTable(
  'debt_adjustment_allocations',
  {
    adjustmentId: text('adjustment_id')
      .notNull()
      .references(() => debtAdjustments.id),
    invoiceId: text('invoice_id')
      .notNull()
      .references(() => invoices.id),
    amount: integer('amount').notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.adjustmentId, table.invoiceId] }),
    index('debt_adjustment_allocations_by_invoice').on(table.invoiceId),
    isPositiveInteger('debt_adjustment_allocations_amount_valid', table.amount),
  ],
)

export const invoiceItems = sqliteTable(
  'invoice_items',
  {
    id: text('id').primaryKey(),
    invoiceId: text('invoice_id')
      .notNull()
      .references(() => invoices.id),
    productId: text('product_id')
      .notNull()
      .references(() => products.id),
    /** Số lượng × 1000, luôn dương; bán hay trả do loại hoá đơn quyết định. */
    quantity: integer('quantity').notNull(),
    unitPrice: integer('unit_price').notNull(),
    discount: integer('discount').notNull().default(0),
    /** R6: giá vốn tại thời điểm bán. */
    costPrice: integer('cost_price').notNull(),
    lineTotal: integer('line_total').notNull(),
  },
  (table) => [
    index('invoice_items_by_invoice').on(table.invoiceId),
    isPositiveInteger('invoice_items_quantity_valid', table.quantity),
    isNonNegativeInteger('invoice_items_unit_price_valid', table.unitPrice),
    isNonNegativeInteger('invoice_items_discount_valid', table.discount),
    isNonNegativeInteger('invoice_items_cost_price_valid', table.costPrice),
    isNonNegativeInteger('invoice_items_line_total_valid', table.lineTotal),
  ],
)
