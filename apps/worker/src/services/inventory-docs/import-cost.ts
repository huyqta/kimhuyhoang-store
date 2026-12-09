import { sql } from 'drizzle-orm'
import type { Database } from '../../db/client'
import { products } from '../../db/schema/catalog'

/**
 * R6: giá vốn bình quân gia quyền chung mọi cửa hàng, tính bằng SQL từ các dòng của phiếu đã
 * lưu trong cùng batch. Phải đứng **trước** câu ghi sổ kho vì dùng tồn cũ. Số lượng cùng đơn vị
 * × 1000 ở tử và mẫu nên không cần đổi ra đơn vị thật; số nguyên, làm tròn half-up ở bước cuối.
 * Tồn cũ âm (kho cho phép tồn âm) tính là 0.
 */
export function buildCostUpdate(db: Database, docId: string, now: number) {
  const received = sql`(SELECT quantity FROM inventory_doc_items WHERE doc_id = ${docId} AND product_id = products.id)`
  const price = sql`(SELECT unit_price FROM inventory_doc_items WHERE doc_id = ${docId} AND product_id = products.id)`
  const onHand = sql`MAX(COALESCE((SELECT SUM(quantity) FROM stock WHERE product_id = products.id), 0), 0)`
  const total = sql`(${onHand} + ${received})`
  return db
    .update(products)
    .set({
      costPrice: sql`(2 * (${onHand} * products.cost_price + ${received} * ${price}) + ${total}) / (2 * ${total})`,
      updatedAt: now,
    })
    .where(sql`products.id IN (SELECT product_id FROM inventory_doc_items WHERE doc_id = ${docId})`)
}
