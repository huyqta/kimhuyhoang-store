import { groupThousands, TYPED_INTEGER } from './digits'

const MONEY = new RegExp(`^${TYPED_INTEGER}$`)

/** R9: tiền VNĐ là số nguyên. Trả về dạng `1.250.000đ`. */
export function formatMoney(amount: number): string {
  if (!Number.isSafeInteger(amount)) throw new RangeError(`Số tiền phải là số nguyên: ${String(amount)}`)
  return `${amount < 0 ? '-' : ''}${groupThousands(String(Math.abs(amount)))}đ`
}

const MILLI = 1000n

/**
 * R9: thành tiền = đơn giá × số lượng (× 1000), làm tròn half-up về đồng. Tính bằng BigInt vì
 * tích trung gian có thể vượt số nguyên chính xác của `number`.
 */
export function lineAmount(unitPrice: number, quantityMilli: number): number {
  const isValid = (value: number) => Number.isSafeInteger(value) && value >= 0
  if (!isValid(unitPrice) || !isValid(quantityMilli)) {
    throw new RangeError('Đơn giá và số lượng phải là số nguyên không âm')
  }
  const amount = Number((BigInt(unitPrice) * BigInt(quantityMilli) + MILLI / 2n) / MILLI)
  if (!Number.isSafeInteger(amount)) throw new RangeError('Thành tiền quá lớn')
  return amount
}

/** Số tiền người dùng gõ (`125000`, `125.000`) → số nguyên VNĐ; `null` khi không đọc được. */
export function parseMoney(text: string): number | null {
  const typed = text.trim()
  if (!MONEY.test(typed)) return null
  const amount = Number(typed.replaceAll('.', ''))
  return Number.isSafeInteger(amount) ? amount : null
}
