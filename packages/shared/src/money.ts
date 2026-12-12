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

/**
 * R9: tổng tiền hàng của chứng từ đang nhập (chưa trừ giảm giá). `null` khi còn dòng chưa hợp lệ hoặc
 * tổng vượt số nguyên chính xác: thà chưa hiện tổng còn hơn hiện tổng sai.
 */
export function sumLineAmounts(lines: readonly { unitPrice: number; quantity: number }[]): number | null {
  try {
    const total = lines.reduce((sum, line) => sum + lineAmount(line.unitPrice, line.quantity), 0)
    return Number.isSafeInteger(total) ? total : null
  } catch (error) {
    if (error instanceof RangeError) return null
    throw error
  }
}

/**
 * R9: phần của `amount` ứng với `part` trên `whole`, làm tròn half-up về đồng. `whole` bằng 0 thì
 * không có gì để chia.
 */
export function proportion(amount: number, part: number, whole: number): number {
  const isValid = (value: number) => Number.isSafeInteger(value) && value >= 0
  if (![amount, part, whole].every(isValid) || part > whole) {
    throw new RangeError('Chỉ chia được theo tỷ lệ các số nguyên không âm, phần không lớn hơn tổng')
  }
  if (whole === 0) return 0
  return Number((BigInt(amount) * BigInt(part) * 2n + BigInt(whole)) / (BigInt(whole) * 2n))
}

/** Số tiền người dùng gõ (`125000`, `125.000`) → số nguyên VNĐ; `null` khi không đọc được. */
export function parseMoney(text: string): number | null {
  const typed = text.trim()
  if (!MONEY.test(typed)) return null
  const amount = Number(typed.replaceAll('.', ''))
  return Number.isSafeInteger(amount) ? amount : null
}
