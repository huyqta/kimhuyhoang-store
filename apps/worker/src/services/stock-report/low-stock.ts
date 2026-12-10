import type { LowStockList, StockReportQuery } from '@kimhuyhoang/shared'
import { stockOnHand } from '../../db/queries/product-list'
import { lowStockClauses } from '../../db/queries/stock-report'
import { products } from '../../db/schema/catalog'
import { decodeIdCursor, toPage } from '../../lib/cursor'
import type { Actor, ServiceDeps } from '../deps'
import { filterFor } from './scope'

/** F7: hàng đang kinh doanh có tổng tồn trong phạm vi lọc thấp hơn tồn tối thiểu. */
export async function listLowStock(
  deps: ServiceDeps,
  actor: Actor,
  query: StockReportQuery,
): Promise<LowStockList> {
  const filter = await filterFor(deps, actor, query)
  const { where, orderBy } = lowStockClauses(filter, query.cursor ? decodeIdCursor(query.cursor) : undefined)
  const rows = await deps.db
    .select({
      id: products.id,
      code: products.code,
      name: products.name,
      unit: products.unit,
      categoryId: products.categoryId,
      quantity: stockOnHand(filter),
      minStock: products.minStock,
    })
    .from(products)
    .where(where)
    .orderBy(...orderBy)
    .limit(query.limit + 1)
  return toPage(rows, query.limit, (row) => ({ id: row.id }))
}
