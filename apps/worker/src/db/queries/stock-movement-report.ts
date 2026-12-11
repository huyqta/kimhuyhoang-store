import { and, eq, gt, lt, sql } from 'drizzle-orm'
import type { Database } from '../client'
import { products } from '../schema/catalog'
import { stockMovements } from '../schema/inventory'
import { stock } from '../schema/stock'
import { warehouses } from '../schema/stores'
import { inCategory } from './product-list'
import { type StockReportFilter, stockWarehouse, warehousesIn } from './stock-report'

export interface MovementPeriod {
  /** Unix ms, kỳ là `[start, end)`. */
  start: number
  end: number
}

/**
 * R1: một dòng mỗi hàng, cộng từ sổ kho. Đi theo khoá chính của `stock` (mọi (hàng, kho) có biến
 * động đều có dòng ở đó) rồi vào sổ bằng index `stock_movements_card`, nên không quét cả sổ và dừng
 * khi đủ trang.
 */
export function stockMovementReportQuery(
  db: Database,
  { categoryId, ...scope }: StockReportFilter,
  { start, end }: MovementPeriod,
  page: { afterId?: string | undefined; limit: number },
) {
  const change = stockMovements.quantityChange
  const inPeriod = sql`${stockMovements.createdAt} >= ${start}`
  const opening = sql<number>`sum(CASE WHEN ${inPeriod} THEN 0 ELSE ${change} END)`
  const incoming = sql<number>`sum(CASE WHEN ${inPeriod} AND ${change} > 0 THEN ${change} ELSE 0 END)`
  const outgoing = sql<number>`sum(CASE WHEN ${inPeriod} AND ${change} < 0 THEN -${change} ELSE 0 END)`
  return (
    db
      .select({
        id: stock.productId,
        code: products.code,
        name: products.name,
        unit: products.unit,
        categoryId: products.categoryId,
        isActive: products.isActive,
        openingQuantity: opening.as('opening_quantity'),
        inQuantity: incoming.as('in_quantity'),
        outQuantity: outgoing.as('out_quantity'),
      })
      .from(stock)
      .innerJoin(products, eq(products.id, stock.productId))
      .innerJoin(warehouses, stockWarehouse)
      .innerJoin(
        stockMovements,
        and(
          eq(stockMovements.productId, stock.productId),
          eq(stockMovements.warehouseId, stock.warehouseId),
          lt(stockMovements.createdAt, end),
        ),
      )
      .where(
        and(
          warehousesIn(scope),
          // Dấu `+`: không cho SQLite đi từ index theo nhóm, vì như vậy phải cộng sổ của cả nhóm rồi
          // mới cắt trang.
          categoryId === undefined ? undefined : sql`+(${inCategory(categoryId)})`,
          page.afterId === undefined ? undefined : gt(stock.productId, page.afterId),
        ),
      )
      .groupBy(stock.productId)
      // Hàng đã hết từ trước kỳ và không phát sinh thì không có gì để báo cáo.
      .having(sql`${opening} <> 0 OR ${incoming} <> 0 OR ${outgoing} <> 0`)
      .orderBy(stock.productId)
      .limit(page.limit)
  )
}
