import type { Debtor } from './schemas/debt'
import { DAY_MS, toVnDateString, vnDayRange } from './time'

/** F8: nhóm tuổi nợ, theo thứ tự từ mới tới cũ. */
export const DEBT_AGES = ['UP_TO_30', 'FROM_31_TO_60', 'OVER_60'] as const

export type DebtAge = (typeof DEBT_AGES)[number]

/** Số ngày tuổi lớn nhất của hai nhóm đầu. */
const MAX_DAYS = { UP_TO_30: 30, FROM_31_TO_60: 60 }

/**
 * Thời điểm bán sớm nhất còn thuộc từng nhóm, để xếp tuổi ngay trong SQL; bán trước cả hai mốc là
 * `OVER_60`.
 */
export function debtAgeStarts(now: number): Record<keyof typeof MAX_DAYS, number> {
  const today = vnDayRange(toVnDateString(now)).start
  return {
    UP_TO_30: today - MAX_DAYS.UP_TO_30 * DAY_MS,
    FROM_31_TO_60: today - MAX_DAYS.FROM_31_TO_60 * DAY_MS,
  }
}

/** Tuổi nợ đếm theo ngày Việt Nam, từ ngày bán: 0–30, 31–60, trên 60 ngày. */
export function debtAge(soldAt: number, now: number): DebtAge {
  const starts = debtAgeStarts(now)
  if (soldAt >= starts.UP_TO_30) return 'UP_TO_30'
  return soldAt >= starts.FROM_31_TO_60 ? 'FROM_31_TO_60' : 'OVER_60'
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

/** F8: khung chat Zalo của khách để gửi tay lời nhắc nợ; `null` khi khách không có số. */
export function zaloChatUrl(phone: string): string | null {
  return phone ? `https://zalo.me/${phone}` : null
}
