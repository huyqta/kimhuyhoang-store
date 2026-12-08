import { integer, primaryKey, sqliteTable, text } from 'drizzle-orm/sqlite-core'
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
    isInteger('stock_quantity_integer', table.quantity),
  ],
)
