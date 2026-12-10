import { index, integer, primaryKey, sqliteTable, text } from 'drizzle-orm/sqlite-core'
import { products } from './catalog'
import { isInteger } from './checks'
import { warehouses } from './stores'

// R3: trigger chặn tồn âm nằm trong migration viết tay.
export const stock = sqliteTable(
  'stock',
  {
    productId: text('product_id')
      .notNull()
      .references(() => products.id),
    warehouseId: text('warehouse_id')
      .notNull()
      .references(() => warehouses.id),
    /** Số lượng × 1000; âm chỉ khi kho cho phép. */
    quantity: integer('quantity').notNull(),
    updatedAt: integer('updated_at').notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.productId, table.warehouseId] }),
    // Khoá chính bắt đầu bằng hàng; xem tồn theo kho cần chỉ mục riêng.
    index('stock_by_warehouse').on(table.warehouseId),
    // Bản cập nhật của danh mục bán hàng: tồn đổi ở kho bán hàng từ một mốc.
    index('stock_by_warehouse_updated_at').on(table.warehouseId, table.updatedAt),
    isInteger('stock_quantity_integer', table.quantity),
  ],
)
