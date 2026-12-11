import type { LowStockList, StockReportQuery } from '@kimhuyhoang/shared'
import { type StockScope, stockOnHand } from '../../db/queries/product-list'
import { lowStockClauses, lowStockCountQuery } from '../../db/queries/stock-report'
import { products } from '../../db/schema/catalog'
import { decodeIdCursor, toPage } from '../../lib/cursor'
import type { Actor, ServiceDeps } from '../deps'
import { filterFor, storeScope } from './scope'

const lineColumns = (scope: StockScope) => ({
  id: products.id,
  code: products.code,
  name: products.name,
  unit: products.unit,
  categoryId: products.categoryId,
  quantity: stockOnHand(scope),
  minStock: products.minStock,
})

/**
 * Số hàng sắp hết kèm vài dòng đầu, cho màn Tổng quan. Phạm vi: Admin tính mọi kho, nhân viên tính
 * kho của cửa hàng đang làm việc (R12).
 */
export async function summarizeLowStock(deps: ServiceDeps, actor: Actor, limit: number) {
  const filter = { storeId: storeScope(actor) }
  const total = (await lowStockCountQuery(deps.db, filter).get())?.total ?? 0
  // Không có hàng nào thì khỏi duyệt danh mục lần nữa để lấy dòng.
  if (total === 0) return { count: 0, items: [] }
  const { where, orderBy } = lowStockClauses(filter)
  const items = await deps.db
    .select(lineColumns(filter))
    .from(products)
    .where(where)
    .orderBy(...orderBy)
    .limit(limit)
  return { count: total, items }
}

/** F7: hàng đang kinh doanh có tổng tồn trong phạm vi lọc thấp hơn tồn tối thiểu. */
export async function listLowStock(
  deps: ServiceDeps,
  actor: Actor,
  query: StockReportQuery,
): Promise<LowStockList> {
  const filter = await filterFor(deps, actor, query)
  const { where, orderBy } = lowStockClauses(filter, query.cursor ? decodeIdCursor(query.cursor) : undefined)
  const rows = await deps.db
    .select(lineColumns(filter))
    .from(products)
    .where(where)
    .orderBy(...orderBy)
    .limit(query.limit + 1)
  return toPage(rows, query.limit, (row) => ({ id: row.id }))
}
