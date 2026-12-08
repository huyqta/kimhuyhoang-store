import { type SQL, sql } from 'drizzle-orm'

// Tên bảng viết thẳng để dùng được cả trong câu ghi lẫn `insert().select()`.

/** R4: đúng khi kho không còn dòng tồn khác 0, kiểm tra ngay trong câu ghi. */
export const warehouseIsEmpty = (warehouseId: string): SQL => sql`NOT EXISTS (SELECT 1 FROM stock
  WHERE stock.warehouse_id = ${warehouseId} AND stock.quantity <> 0)`

/** R4: đúng khi mọi kho của cửa hàng đều hết tồn. */
export const storeIsEmpty = (storeId: string): SQL => sql`NOT EXISTS (SELECT 1 FROM stock
  JOIN warehouses AS w ON w.id = stock.warehouse_id
  WHERE w.store_id = ${storeId} AND stock.quantity <> 0)`
