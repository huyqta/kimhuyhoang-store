import { type DebtReport, type DebtReportQuery, debtAgeStarts } from '@kimhuyhoang/shared'
import { openDebtByAge } from '../../db/queries/open-invoices'
import { receivableQuery } from '../../db/queries/receivable'
import { type Actor, requireAdmin, type ServiceDeps } from '../deps'

type ByAge = DebtReport['byAge']
type StoreRow = Awaited<ReturnType<typeof openDebtByAge>>[number]

const NOTHING: ByAge = { UP_TO_30: 0, FROM_31_TO_60: 0, OVER_60: 0 }

/** R9: cộng số nguyên VNĐ. */
const add = (a: ByAge, b: ByAge): ByAge => ({
  UP_TO_30: a.UP_TO_30 + b.UP_TO_30,
  FROM_31_TO_60: a.FROM_31_TO_60 + b.FROM_31_TO_60,
  OVER_60: a.OVER_60 + b.OVER_60,
})

const sumOf = (byAge: ByAge) => byAge.UP_TO_30 + byAge.FROM_31_TO_60 + byAge.OVER_60

const storeOf = ({ storeId, storeName, upTo30, from31To60, over60 }: StoreRow) => {
  const byAge = { UP_TO_30: upTo30, FROM_31_TO_60: from31To60, OVER_60: over60 }
  return { storeId, storeName, total: sumOf(byAge), byAge }
}

/** F7: nợ phải thu hiện tại theo cửa hàng và tuổi nợ. Chỉ Admin (R12). */
export async function getDebtReport(
  deps: ServiceDeps,
  actor: Actor,
  { storeId }: DebtReportQuery,
): Promise<DebtReport> {
  requireAdmin(actor)
  const { db } = deps
  // Đọc trong một batch: chứng từ ghi xen giữa không làm hai con số lệch nhau.
  const [receivable, rows] = await db.batch([
    receivableQuery(db),
    openDebtByAge(db, debtAgeStarts(deps.now()), storeId),
  ])
  const stores = rows.map(storeOf)
  const byAge = stores.map((store) => store.byAge).reduce(add, NOTHING)
  const invoiced = sumOf(byAge)
  // R11: nợ gắn với khách; phần không thuộc hoá đơn nào chỉ hiện khi xem toàn chuỗi.
  const total = storeId ? invoiced : (receivable[0]?.total ?? 0)
  return { total, byAge, uninvoiced: total - invoiced, stores }
}
