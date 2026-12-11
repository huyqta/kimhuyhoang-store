import type { Debtor } from './schemas/debt'
import { toVnDateString } from './time'

const DAY_MS = 86_400_000

/** F8: nhóm tuổi nợ, theo thứ tự từ mới tới cũ. */
export const DEBT_AGES = ['UP_TO_30', 'FROM_31_TO_60', 'OVER_60'] as const

export type DebtAge = (typeof DEBT_AGES)[number]

/** Tuổi nợ đếm theo ngày Việt Nam, từ ngày bán: 0–30, 31–60, trên 60 ngày. */
export function debtAge(soldAt: number, now: number): DebtAge {
  const days = (Date.parse(toVnDateString(now)) - Date.parse(toVnDateString(soldAt))) / DAY_MS
  if (days <= 30) return 'UP_TO_30'
  return days <= 60 ? 'FROM_31_TO_60' : 'OVER_60'
}

/**
 * Số tiền và ngày của hoá đơn nợ cũ nhất đang xét. Không chọn cửa hàng: tổng dư nợ (R11). Chọn cửa
 * hàng: chỉ các hoá đơn chưa trả ở đó; không có hoá đơn nào thì trả `null`.
 */
export function debtorView({ debtBalance, openByStore }: Debtor, storeId?: string) {
  if (storeId) {
    const store = openByStore.find((row) => row.storeId === storeId)
    return store ? { amount: store.remaining, oldestSoldAt: store.oldestSoldAt } : null
  }
  const dates = openByStore.map((row) => row.oldestSoldAt)
  return { amount: debtBalance, oldestSoldAt: dates.length > 0 ? Math.min(...dates) : null }
}

export interface DebtorFilter {
  storeId?: string | undefined
  /** R9: VNĐ, tính cả hai đầu. */
  minAmount?: number | undefined
  maxAmount?: number | undefined
  age?: DebtAge | undefined
}

export function matchesDebtor(
  debtor: Debtor,
  { storeId, minAmount = 0, maxAmount = Infinity, age }: DebtorFilter,
  now: number,
): boolean {
  const view = debtorView(debtor, storeId)
  if (!view || view.amount < minAmount || view.amount > maxAmount) return false
  if (!age) return true
  return view.oldestSoldAt !== null && debtAge(view.oldestSoldAt, now) === age
}
