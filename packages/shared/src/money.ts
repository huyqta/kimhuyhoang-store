import { groupThousands, TYPED_INTEGER } from './digits'

const MONEY = new RegExp(`^${TYPED_INTEGER}$`)

/** R9: tiền VNĐ là số nguyên. Trả về dạng `1.250.000đ`. */
export function formatMoney(amount: number): string {
  if (!Number.isSafeInteger(amount)) throw new RangeError(`Số tiền phải là số nguyên: ${String(amount)}`)
  return `${amount < 0 ? '-' : ''}${groupThousands(String(Math.abs(amount)))}đ`
}

/** Số tiền người dùng gõ (`125000`, `125.000`) → số nguyên VNĐ; `null` khi không đọc được. */
export function parseMoney(text: string): number | null {
  const typed = text.trim()
  if (!MONEY.test(typed)) return null
  const amount = Number(typed.replaceAll('.', ''))
  return Number.isSafeInteger(amount) ? amount : null
}
