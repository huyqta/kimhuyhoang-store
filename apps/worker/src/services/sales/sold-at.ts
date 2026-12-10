import {
  DomainError,
  ErrorCode,
  INVOICE_MAX_BACKDATE_DAYS,
  toVnDateString,
  vnDayRange,
} from '@kimhuyhoang/shared'

const DAY_MS = 86_400_000

/**
 * Thời điểm bán theo ngày người nhập chọn: giữ giờ hiện tại, lùi về đúng ngày đó (giờ Việt Nam).
 * Không nhận ngày tương lai hay quá `INVOICE_MAX_BACKDATE_DAYS` ngày trước.
 */
export function resolveSoldAt(soldDate: string | undefined, now: number): number {
  if (soldDate === undefined) return now
  const daysAgo = (vnDayRange(toVnDateString(now)).start - vnDayRange(soldDate).start) / DAY_MS
  if (daysAgo < 0 || daysAgo > INVOICE_MAX_BACKDATE_DAYS) {
    throw new DomainError(
      ErrorCode.ValidationError,
      `Ngày bán phải trong ${String(INVOICE_MAX_BACKDATE_DAYS)} ngày gần đây, không sau hôm nay`,
    )
  }
  return now - daysAgo * DAY_MS
}
