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
 * Câu lệnh ghi sổ kho (R1) cho mọi chứng từ: với mỗi dòng, upsert `stock` rồi thêm một dòng
 * `stock_movements`. Chỉ dựng câu lệnh; service cấp cao nhất đưa vào batch của chứng từ (R2).
 * Tồn sau biến động đọc bằng SQL ngay sau upsert nên đúng cả khi một hàng xuất hiện nhiều lần
 * hoặc hai request chạy gần nhau (R4). Vượt tồn thì trigger trên `stock` huỷ cả batch (R3),
 * `runBatch` đổi thành `INSUFFICIENT_STOCK`.
 */
export function buildStockMovements(db: Database, input: StockMovementsInput): Statements {
  const { lines, refType, refId, createdBy, now, newId } = input
  const statements = lines.flatMap(({ productId, warehouseId, quantityChange }) => {
    // R9: số lượng là số nguyên; 0 là dòng vô nghĩa và bị CHECK của sổ từ chối.
    if (!Number.isSafeInteger(quantityChange) || quantityChange === 0) {
      throw invalid('Số lượng biến động phải là số nguyên khác 0')
    }
    return [
      db
        .insert(stock)
        .values({ productId, warehouseId, quantity: quantityChange, updatedAt: now })
        .onConflictDoUpdate({
          target: [stock.productId, stock.warehouseId],
          set: { quantity: sql`${stock.quantity} + ${quantityChange}`, updatedAt: now },
        }),
      db.insert(stockMovements).values({
        id: newId(),
        productId,
        warehouseId,
        quantityChange,
        quantityAfter: sql`(SELECT ${stock.quantity} FROM ${stock}
          WHERE ${stock.productId} = ${productId} AND ${stock.warehouseId} = ${warehouseId})`,
        refType,
        refId,
        createdBy,
        createdAt: now,
      }),
    ]
  })
  const [first, ...rest] = statements
  if (!first) throw invalid('Chứng từ phải có ít nhất một dòng hàng')
  return [first, ...rest]
}

const invalid = (message: string) => new DomainError(ErrorCode.ValidationError, message)
