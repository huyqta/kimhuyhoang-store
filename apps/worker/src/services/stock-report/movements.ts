import { type StockMovementReport, type StockMovementReportQuery, vnDayRange } from '@kimhuyhoang/shared'
import { stockMovementReportQuery } from '../../db/queries/stock-movement-report'
import { decodeIdCursor, toPage } from '../../lib/cursor'
import { type Actor, requireAdmin, type ServiceDeps } from '../deps'
import { filterFor } from './scope'

/** F7: tồn đầu kỳ, nhập, xuất, tồn cuối kỳ của từng hàng, tính từ sổ kho (R1). */
export async function listStockMovementReport(
  deps: ServiceDeps,
  actor: Actor,
  query: StockMovementReportQuery,
): Promise<StockMovementReport> {
  requireAdmin(actor)
  const rows = await stockMovementReportQuery(
    deps.db,
    await filterFor(deps, actor, query),
    { start: vnDayRange(query.from).start, end: vnDayRange(query.to).end },
    { afterId: query.cursor ? decodeIdCursor(query.cursor) : undefined, limit: query.limit + 1 },
  )
  const lines = rows.map((row) => ({
    ...row,
    closingQuantity: row.openingQuantity + row.inQuantity - row.outQuantity,
  }))
  return toPage(lines, query.limit, (line) => ({ id: line.id }))
}
