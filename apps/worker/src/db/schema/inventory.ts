import { sql } from 'drizzle-orm'
import { check, index, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core'
import { products } from './catalog'
import { bare, isInteger, isNonNegativeInteger } from './checks'
import { stores, warehouses } from './stores'
import { users } from './users'

/** Phiếu nhập, xuất, chuyển kho. Phiếu DONE không sửa; sai thì huỷ (R5). */
export const inventoryDocs = sqliteTable(
  'inventory_docs',
  {
    id: text('id').primaryKey(),
    /** R8: số chứng từ do `buildDocNumber` sinh trong cùng batch. */
    docNo: text('doc_no').notNull().unique(),
    storeId: text('store_id')
      .notNull()
      .references(() => stores.id),
    type: text('type', { enum: ['IMPORT', 'EXPORT', 'TRANSFER'] }).notNull(),
    reason: text('reason'),
    /** Kho nhập, kho xuất, hoặc kho nguồn của phiếu chuyển. */
    warehouseId: text('warehouse_id')
      .notNull()
      .references(() => warehouses.id),
    /** Chỉ có ở phiếu chuyển kho. */
    toWarehouseId: text('to_warehouse_id').references(() => warehouses.id),
    supplierName: text('supplier_name'),
    status: text('status', { enum: ['DRAFT', 'DONE', 'CANCELLED'] }).notNull(),
    note: text('note'),
    createdBy: text('created_by')
      .notNull()
      .references(() => users.id),
    createdAt: integer('created_at').notNull(),
    cancelledBy: text('cancelled_by').references(() => users.id),
    cancelledAt: integer('cancelled_at'),
  },
  (table) => [
    // ADR 0008: mỗi cách sắp xếp của danh sách (có và không lọc loại) cần một index, kết thúc bằng `id`.
    index('inventory_docs_by_store').on(table.storeId, table.createdAt, table.id),
    index('inventory_docs_by_store_type_time').on(table.storeId, table.type, table.createdAt, table.id),
    index('inventory_docs_by_store_doc_no').on(table.storeId, table.docNo, table.id),
    index('inventory_docs_by_store_type_doc_no').on(table.storeId, table.type, table.docNo, table.id),
    check('inventory_docs_type_valid', sql`${bare(table.type)} IN ('IMPORT', 'EXPORT', 'TRANSFER')`),
    check('inventory_docs_status_valid', sql`${bare(table.status)} IN ('DRAFT', 'DONE', 'CANCELLED')`),
    check(
      'inventory_docs_transfer_target',
      sql`(${bare(table.type)} = 'TRANSFER' AND ${bare(table.toWarehouseId)} IS NOT NULL AND ${bare(table.toWarehouseId)} <> ${bare(table.warehouseId)})
        OR (${bare(table.type)} <> 'TRANSFER' AND ${bare(table.toWarehouseId)} IS NULL)`,
    ),
    // R5: thông tin huỷ đi cùng trạng thái CANCELLED.
    check(
      'inventory_docs_cancel_info',
      sql`(${bare(table.status)} = 'CANCELLED' AND ${bare(table.cancelledBy)} IS NOT NULL AND ${bare(table.cancelledAt)} IS NOT NULL)
        OR (${bare(table.status)} <> 'CANCELLED' AND ${bare(table.cancelledBy)} IS NULL AND ${bare(table.cancelledAt)} IS NULL)`,
    ),
  ],
)

export const inventoryDocItems = sqliteTable(
  'inventory_doc_items',
  {
    id: text('id').primaryKey(),
    docId: text('doc_id')
      .notNull()
      .references(() => inventoryDocs.id),
    productId: text('product_id')
      .notNull()
      .references(() => products.id),
    /** Số lượng × 1000, luôn dương; chiều nhập/xuất do loại phiếu quyết định. */
    quantity: integer('quantity').notNull(),
    unitPrice: integer('unit_price').notNull().default(0),
  },
  (table) => [
    index('inventory_doc_items_by_doc').on(table.docId),
    // F3: trigger chặn khai tồn đầu kỳ hai lần tra theo hàng.
    index('inventory_doc_items_by_product').on(table.productId, table.docId),
    check(
      'inventory_doc_items_quantity_valid',
      sql`typeof(${bare(table.quantity)}) = 'integer' AND ${bare(table.quantity)} > 0`,
    ),
    isNonNegativeInteger('inventory_doc_items_unit_price_valid', table.unitPrice),
  ],
)

/** Sổ biến động kho (R1): nguồn của thẻ kho và báo cáo XNT. Chỉ thêm, không sửa. */
export const stockMovements = sqliteTable(
  'stock_movements',
  {
    id: text('id').primaryKey(),
    productId: text('product_id')
      .notNull()
      .references(() => products.id),
    warehouseId: text('warehouse_id')
      .notNull()
      .references(() => warehouses.id),
    /** Số lượng × 1000; dương là nhập, âm là xuất. */
    quantityChange: integer('quantity_change').notNull(),
    /** Tồn sau biến động; âm được khi kho cho phép tồn âm. */
    quantityAfter: integer('quantity_after').notNull(),
    refType: text('ref_type', { enum: ['INVOICE', 'INVENTORY_DOC'] }).notNull(),
    /** Không có khoá ngoại: trỏ tới hoá đơn hoặc phiếu kho tuỳ `ref_type`. */
    refId: text('ref_id').notNull(),
    createdBy: text('created_by')
      .notNull()
      .references(() => users.id),
    createdAt: integer('created_at').notNull(),
  },
  (table) => [
    index('stock_movements_card').on(table.productId, table.warehouseId, table.createdAt),
    // R5: tìm dòng sổ của một chứng từ khi huỷ, và dòng gốc của nó trên thẻ kho.
    index('stock_movements_by_ref').on(table.refId, table.productId, table.warehouseId),
    check(
      'stock_movements_change_valid',
      sql`typeof(${bare(table.quantityChange)}) = 'integer' AND ${bare(table.quantityChange)} <> 0`,
    ),
    isInteger('stock_movements_after_integer', table.quantityAfter),
    check('stock_movements_ref_type_valid', sql`${bare(table.refType)} IN ('INVOICE', 'INVENTORY_DOC')`),
  ],
)
