import { lineAmount } from './money'

interface Line {
  /** R9: số lượng × 1000. */
  quantity: number
  /** R9: VNĐ. */
  unitPrice: number
  /** R9: giảm giá của cả dòng, VNĐ. */
  discount: number
}

/**
 * R9: tiền hàng của một hoá đơn, dùng chung cho màn bán hàng và máy chủ để hai bên không lệch nhau.
 * Giảm giá quá tay cho ra số âm; nơi gọi tự từ chối.
 */
export function invoiceTotals<Item extends Line>(items: Item[], discount: number) {
  const lines = items.map((item) => ({
    ...item,
    lineTotal: lineAmount(item.unitPrice, item.quantity) - item.discount,
  }))
  const subtotal = lines.reduce((sum, line) => sum + line.lineTotal, 0)
  return { lines, subtotal, total: subtotal - discount }
}

const isAmount = (value: number) => Number.isSafeInteger(value) && value >= 0

/**
 * Chia tổng tiền thành tiền mặt thực thu, tiền thừa và phần ghi nợ. `cashGiven` là tiền khách đưa;
 * `null` (để trống) nghĩa là khách trả đủ phần còn lại sau chuyển khoản. `null` trả về khi số nhập
 * không hợp lệ hoặc chuyển khoản lớn hơn tổng.
 */
export function settlePayment(
  total: number,
  { cashGiven, transfer }: { cashGiven: number | null; transfer: number },
): { paidCash: number; change: number; debt: number } | null {
  const due = total - transfer
  if (!isAmount(transfer) || !isAmount(due)) return null
  if (cashGiven === null) return { paidCash: due, change: 0, debt: 0 }
  if (!isAmount(cashGiven)) return null
  const paidCash = Math.min(cashGiven, due)
  return { paidCash, change: cashGiven - paidCash, debt: due - paidCash }
}
