/** Chấm ngăn hàng nghìn của một chuỗi chữ số. */
export const groupThousands = (digits: string): string => digits.replace(/\B(?=(\d{3})+$)/g, '.')

/** Số nguyên không âm người dùng gõ: `1250000` hoặc có chấm ngăn nghìn `1.250.000`. */
export const TYPED_INTEGER = String.raw`(?:\d{1,3}(?:\.\d{3})+|\d+)`
