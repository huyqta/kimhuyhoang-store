import { DomainError, ErrorCode } from '@kimhuyhoang/shared'
import { sql } from 'drizzle-orm'
import type { Database } from '../../db/client'
import { stockMovements } from '../../db/schema/inventory'
import { stock } from '../../db/schema/stock'
import type { Statements } from '../../db/batch'

/** Một biến động tồn: số lượng × 1000, dương là nhập, âm là xuất. */
export interface StockLine {
  productId: string
  warehouseId: string
  quantityChange: number
}

export interface StockMovementsInput {
  lines: StockLine[]
  refType: typeof stockMovements.$inferInsert.refType
  /** Hoá đơn hoặc phiếu kho gây ra biến động. */
  refId: string
  createdBy: string
  now: number
  newId: () => string
}

/**
 * Câu lệnh ghi sổ kho (R1) cho mọi chứng từ: upsert `stock` theo từng (hàng, kho) rồi thêm một
 * dòng `stock_movements` cho mỗi dòng. Luôn là hai câu lệnh, các dòng đi qua một tham số JSON, để
 * chi phí CPU không tăng theo số dòng (ADR 0001). Chỉ dựng câu lệnh; service cấp cao nhất đưa vào
 * batch của chứng từ (R2). Tồn sau biến động tính bằng SQL từ tồn vừa cập nhật trừ các dòng đứng
 * sau cùng (hàng, kho), nên đúng cả khi hai request chạy gần nhau (R4). Vượt tồn thì trigger trên
 * `stock` huỷ cả batch (R3), `runBatch` đổi thành `INSUFFICIENT_STOCK`.
 */
export function buildStockMovements(db: Database, input: StockMovementsInput): Statements {
  const { lines, refType, refId, createdBy, now, newId } = input
  if (lines.length === 0) throw invalid('Chứng từ phải có ít nhất một dòng hàng')
  // R9: số lượng là số nguyên; 0 là dòng vô nghĩa và bị CHECK của sổ từ chối.
  if (lines.some((line) => !Number.isSafeInteger(line.quantityChange) || line.quantityChange === 0)) {
    throw invalid('Số lượng biến động phải là số nguyên khác 0')
  }
  const json = JSON.stringify(lines.map((line) => ({ id: newId(), ...line })))
  return [
    db
      .insert(stock)
      // `insert().select(sql)` ghi theo thứ tự cột khai báo trong schema. `WHERE true` để SQLite
      // không hiểu nhầm `ON CONFLICT` là điều kiện join.
      .select(
        sql`SELECT value ->> 'productId', value ->> 'warehouseId', sum(value ->> 'quantityChange'), ${now}
          FROM json_each(${json}) WHERE true GROUP BY 1, 2`,
      )
      .onConflictDoUpdate({
        target: [stock.productId, stock.warehouseId],
        set: { quantity: sql`${stock.quantity} + excluded.quantity`, updatedAt: now },
      }),
    db.insert(stockMovements).select(
      sql`SELECT line.value ->> 'id', line.value ->> 'productId', line.value ->> 'warehouseId',
          line.value ->> 'quantityChange',
          current.quantity - coalesce(sum(line.value ->> 'quantityChange') OVER (
            PARTITION BY line.value ->> 'productId', line.value ->> 'warehouseId'
            ORDER BY line.key ROWS BETWEEN 1 FOLLOWING AND UNBOUNDED FOLLOWING), 0),
          ${refType}, ${refId}, ${createdBy}, ${now}
        FROM json_each(${json}) AS line
        JOIN stock AS current ON current.product_id = line.value ->> 'productId'
          AND current.warehouse_id = line.value ->> 'warehouseId'
        ORDER BY line.key`,
    ),
  ]
}

const invalid = (message: string) => new DomainError(ErrorCode.ValidationError, message)
