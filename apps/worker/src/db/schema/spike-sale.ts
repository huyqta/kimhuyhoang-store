import { integer, sqliteTable, text } from 'drizzle-orm/sqlite-core'

// Bảng tạm của spike #4 (kiểm chứng R2–R4), không phải mô hình dữ liệu thật.
// Số lượng là số nguyên × 1000 (R9).

export const spikeStock = sqliteTable('spike_stock', {
  productId: text('product_id').primaryKey(),
  quantity: integer('quantity').notNull(),
  updatedAt: integer('updated_at').notNull(),
})

export const spikeInvoices = sqliteTable('spike_invoices', {
  id: text('id').primaryKey(),
  createdAt: integer('created_at').notNull(),
})

export const spikeStockMovements = sqliteTable('spike_stock_movements', {
  id: text('id').primaryKey(),
  invoiceId: text('invoice_id')
    .notNull()
    .references(() => spikeInvoices.id),
  productId: text('product_id').notNull(),
  quantityChange: integer('quantity_change').notNull(),
  quantityAfter: integer('quantity_after').notNull(),
  createdAt: integer('created_at').notNull(),
})
