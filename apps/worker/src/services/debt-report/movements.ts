import {
  type DebtMovementFigures,
  type DebtMovementQuery,
  type DebtMovementReport,
  vnDayRange,
} from '@kimhuyhoang/shared'
import { debtMovementQuery } from '../../db/queries/debt-movements'
import { type Actor, requireAdmin, type ServiceDeps } from '../deps'

type Parts = Omit<DebtMovementFigures, 'netChange'>

const NOTHING: Parts = { newDebt: 0, collected: 0, returned: 0, adjusted: 0 }

/** R9: cộng trừ số nguyên VNĐ. */
const add = (a: Parts, b: Parts): Parts => ({
  newDebt: a.newDebt + b.newDebt,
  collected: a.collected + b.collected,
  returned: a.returned + b.returned,
  adjusted: a.adjusted + b.adjusted,
})

const figuresOf = (parts: Parts): DebtMovementFigures => ({
  ...parts,
  netChange: parts.newDebt - parts.collected - parts.returned + parts.adjusted,
})

/** F7: nợ phát sinh và thu nợ trong kỳ, theo cửa hàng ghi bút toán. Chỉ Admin (R12). */
export async function getDebtMovements(
  deps: ServiceDeps,
  actor: Actor,
  { from, to, storeId }: DebtMovementQuery,
): Promise<DebtMovementReport> {
  requireAdmin(actor)
  const range = { start: vnDayRange(from).start, end: vnDayRange(to).end }
  const rows = await debtMovementQuery(deps.db, { range, storeId })
  const items = rows.map(({ storeId, storeName, sales, returns, payments, adjustments }) => ({
    storeId,
    storeName,
    // Sổ ghi thu nợ và trả hàng bằng số âm; báo cáo hiện số đã thu, đã trừ.
    parts: { newDebt: sales, collected: 0 - payments, returned: 0 - returns, adjusted: adjustments },
  }))
  return {
    items: items.map(({ parts, ...store }) => ({ ...store, ...figuresOf(parts) })),
    totals: figuresOf(items.map((item) => item.parts).reduce(add, NOTHING)),
  }
}
