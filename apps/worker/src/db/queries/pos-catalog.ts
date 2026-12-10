import { and, eq, type SQL, sql } from 'drizzle-orm'
import type { Database } from '../client'
import { products } from '../schema/catalog'
import { stock } from '../schema/stock'
import { effectiveSalePrice } from './effective-price'

interface Scope {
  storeId: string
  /** Kho bán hàng của cửa hàng. */
  warehouseId: string
  /** Có mặt: chỉ hàng đổi từ mốc này, kể cả hàng đã ngừng bán. */
  since?: number | undefined
}

// Mỗi nhánh đi theo index `updated_at` riêng, nên số dòng đọc theo số hàng đã đổi. Đổi giá riêng
// của cửa hàng cũng chạm `products.updated_at`. `UNION ALL`: `IN` tự bỏ trùng, còn `UNION` làm
// SQLite quét cả bảng theo id để trộn hai nhánh.
const changedSince = (warehouseId: string, since: number): SQL => sql`products.id IN (
  SELECT p.id FROM products AS p WHERE p.updated_at >= ${since}
  UNION ALL
  SELECT s.product_id FROM stock AS s WHERE s.warehouse_id = ${warehouseId} AND s.updated_at >= ${since})`

/** Danh mục bán hàng gọn, sắp theo tên khi tải toàn bộ. Không có giá vốn (R12). */
export function posCatalogQuery(db: Database, { storeId, warehouseId, since }: Scope) {
  const query = db
    .select({
      id: products.id,
      code: products.code,
      barcode: sql<string>`coalesce(${products.barcode}, '')`,
      name: products.name,
      nameUnaccent: products.nameUnaccent,
      unit: products.unit,
      price: effectiveSalePrice(storeId),
      stock: sql<number>`coalesce(${stock.quantity}, 0)`,
      isActive: products.isActive,
    })
    .from(products)
    .leftJoin(stock, and(eq(stock.productId, products.id), eq(stock.warehouseId, warehouseId)))
  // R10: lần tải đầu bỏ hàng ngừng bán; bản cập nhật phải kể cả chúng để trình duyệt bỏ đi.
  return since === undefined
    ? query.where(eq(products.isActive, true)).orderBy(products.nameUnaccent, products.id)
    : query.where(changedSince(warehouseId, since))
}
