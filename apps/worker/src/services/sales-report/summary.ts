import type { SalesFigures, SalesReport, SalesReportQuery } from '@kimhuyhoang/shared'
import { salesReportQuery } from '../../db/queries/sales-report'
import { type Actor, requireAdmin, type ServiceDeps } from '../deps'
import { filterOf } from './period'

type Amounts = Pick<SalesFigures, 'invoiceCount' | 'salesTotal' | 'returnTotal' | 'cost'>

/** R9: cộng trừ số nguyên VNĐ. */
const figuresOf = (amounts: Amounts): SalesFigures => {
  const revenue = amounts.salesTotal - amounts.returnTotal
  return { ...amounts, revenue, grossProfit: revenue - amounts.cost }
}

const NOTHING: Amounts = { invoiceCount: 0, salesTotal: 0, returnTotal: 0, cost: 0 }

const add = (a: Amounts, b: Amounts): Amounts => ({
  invoiceCount: a.invoiceCount + b.invoiceCount,
  salesTotal: a.salesTotal + b.salesTotal,
  returnTotal: a.returnTotal + b.returnTotal,
  cost: a.cost + b.cost,
})

/** F7: doanh thu, giá vốn, lãi gộp theo ngày, tháng hoặc cửa hàng. Có giá vốn nên chỉ Admin (R12). */
export async function getSalesReport(
  deps: ServiceDeps,
  actor: Actor,
  query: SalesReportQuery,
): Promise<SalesReport> {
  requireAdmin(actor)
  const rows = await salesReportQuery(deps.db, filterOf(query), query.groupBy)
  return {
    items: rows.map(({ key, storeName, ...amounts }) => ({ key, storeName, ...figuresOf(amounts) })),
    totals: figuresOf(rows.reduce<Amounts>(add, NOTHING)),
  }
}
