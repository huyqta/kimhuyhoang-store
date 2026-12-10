import { DomainError, ErrorCode, type StockValue, type StockValueQuery } from '@kimhuyhoang/shared'
import { eq } from 'drizzle-orm'
import { stockLineClauses, stockValueSum } from '../../db/queries/stock-report'
import { products } from '../../db/schema/catalog'
import { stock } from '../../db/schema/stock'
import { warehouses } from '../../db/schema/stores'
import type { Actor, ServiceDeps } from '../deps'
import { filterFor } from './scope'

/** F7: tổng giá trị tồn khớp bộ lọc, tính bằng SQL trên đúng các dòng của báo cáo tồn (R1). */
export async function getStockValue(
  deps: ServiceDeps,
  actor: Actor,
  query: StockValueQuery,
): Promise<StockValue> {
  // R12: giá trị tồn suy ra từ giá vốn.
  if (actor.role !== 'ADMIN') throw new DomainError(ErrorCode.Forbidden, 'Không có quyền')
  const { where } = stockLineClauses(await filterFor(deps, actor, query))
  const row = await deps.db
    .select({ totalValue: stockValueSum })
    .from(stock)
    .innerJoin(products, eq(products.id, stock.productId))
    // Phải đọc mọi dòng khớp nên để SQLite tự chọn index (khác với lấy từng trang).
    .innerJoin(warehouses, eq(warehouses.id, stock.warehouseId))
    .where(where)
    .get()
  return { totalValue: row?.totalValue ?? 0 }
}
