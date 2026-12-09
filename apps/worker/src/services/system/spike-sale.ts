import { newUuid } from '@kimhuyhoang/shared'
import type { SpikeSale, SpikeSaleInput } from '@kimhuyhoang/shared'
import { sql } from 'drizzle-orm'
import { runBatch } from '../../db/batch'
import { spikeInvoices, spikeStock, spikeStockMovements } from '../../db/schema/spike-sale'
import type { ServiceDeps } from '../deps'

// Luôn 3 câu lệnh, các dòng truyền vào bằng một tham số JSON: dựng 2 câu cho mỗi dòng
// thì hoá đơn 20 dòng vượt 10 ms CPU (đo ở issue #4) và gần chạm 50 truy vấn / request.
export async function createSpikeSale(
  { db, now }: Pick<ServiceDeps, 'db' | 'now'>,
  { id, lines }: SpikeSaleInput,
): Promise<SpikeSale> {
  const createdAt = now()
  const json = JSON.stringify(lines.map((line) => ({ ...line, movementId: newUuid() })))
  await runBatch(db, [
    db.insert(spikeInvoices).values({ id, createdAt }),
    // Không đọc tồn trước (R4): trừ thẳng, trigger quyết định (R3).
    // `insert().select(sql)` ghi theo thứ tự cột khai báo trong schema.
    // `WHERE true` để SQLite không đọc `ON CONFLICT` thành điều kiện join.
    db
      .insert(spikeStock)
      .select(
        sql`SELECT value ->> 'productId', -sum(value ->> 'quantityMilli'), ${createdAt}
          FROM json_each(${json}) WHERE true GROUP BY 1`,
      )
      .onConflictDoUpdate({
        target: spikeStock.productId,
        set: { quantity: sql`${spikeStock.quantity} + excluded.quantity`, updatedAt: createdAt },
      }),
    // Tồn sau mỗi dòng = tồn cuối + số lượng các dòng sau của cùng món.
    db.insert(spikeStockMovements).select(
      sql`SELECT line.value ->> 'movementId', ${id}, stock.product_id, -(line.value ->> 'quantityMilli'),
          stock.quantity + coalesce(sum(line.value ->> 'quantityMilli') OVER (
            PARTITION BY stock.product_id ORDER BY line.key
            ROWS BETWEEN 1 FOLLOWING AND UNBOUNDED FOLLOWING
          ), 0),
          ${createdAt}
        FROM json_each(${json}) AS line
        JOIN spike_stock AS stock ON stock.product_id = line.value ->> 'productId'
        ORDER BY line.key`,
    ),
  ])
  return { id, createdAt }
}
