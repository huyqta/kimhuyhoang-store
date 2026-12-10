/** Chấm ngăn hàng nghìn của một chuỗi chữ số. */
export const groupThousands = (digits: string): string => digits.replace(/\B(?=(\d{3})+$)/g, '.')

/** Số nguyên không âm người dùng gõ: `1250000` hoặc có chấm ngăn nghìn `1.250.000`. */
export const TYPED_INTEGER = String.raw`(?:\d{1,3}(?:\.\d{3})+|\d+)`

/** Số đếm (số dòng, số phiếu…) có chấm ngăn hàng nghìn: `2134` → `2.134`. */
export function formatCount(count: number): string {
  if (!Number.isSafeInteger(count) || count < 0) throw new RangeError(`Số đếm không hợp lệ: ${String(count)}`)
  return groupThousands(String(count))
}
