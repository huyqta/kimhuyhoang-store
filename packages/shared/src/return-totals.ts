import { lineAmount, proportion } from './money'

interface SoldLine {
  productId: string
  /** R9: số lượng đã mua × 1000. */
  quantity: number
  unitPrice: number
  /** Thành tiền của dòng, đã trừ giảm giá dòng. */
  lineTotal: number
  returnedQuantity: number
}

interface SoldInvoice {
  /** Tổng thành tiền các dòng. */
  subtotal: number
  /** Số phải trả sau giảm giá cả đơn. */
  total: number
  returnedSubtotal: number
  lines: SoldLine[]
}

/**
 * R9: tiền hoàn khi trả một số hàng, dùng chung cho form và máy chủ. Giảm giá dòng và giảm giá cả
 * đơn chia theo tỷ lệ. Lấy hiệu của hai số cộng dồn (sau và trước lần này) nên trả nhiều lần cho
 * hết hoá đơn thì tổng tiền hoàn đúng bằng tổng hoá đơn, không lệch do làm tròn.
 * `null` khi có hàng không thuộc hoá đơn hoặc trả quá số còn lại.
 */
export function returnTotals(invoice: SoldInvoice, items: { productId: string; quantity: number }[]) {
  const lines = []
  for (const { productId, quantity } of items) {
    const sold = invoice.lines.find((line) => line.productId === productId)
    if (!sold || quantity <= 0 || quantity > sold.quantity - sold.returnedQuantity) return null
    const valueOf = (returned: number) => proportion(sold.lineTotal, returned, sold.quantity)
    const lineTotal = valueOf(sold.returnedQuantity + quantity) - valueOf(sold.returnedQuantity)
    const discount = Math.max(0, lineAmount(sold.unitPrice, quantity) - lineTotal)
    lines.push({ productId, quantity, unitPrice: sold.unitPrice, discount, lineTotal })
  }
  const subtotal = lines.reduce((sum, line) => sum + line.lineTotal, 0)
  const paidFor = (value: number) => proportion(invoice.total, value, invoice.subtotal)
  const total = paidFor(invoice.returnedSubtotal + subtotal) - paidFor(invoice.returnedSubtotal)
  return { lines, subtotal, discount: subtotal - total, total }
}
