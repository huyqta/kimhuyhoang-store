/** R9: tiền VNĐ là số nguyên. Trả về dạng `1.250.000đ`. */
export function formatMoney(amount: number): string {
  if (!Number.isSafeInteger(amount)) throw new RangeError(`Số tiền phải là số nguyên: ${String(amount)}`)
  const digits = String(Math.abs(amount)).replace(/\B(?=(\d{3})+$)/g, '.')
  return `${amount < 0 ? '-' : ''}${digits}đ`
}
