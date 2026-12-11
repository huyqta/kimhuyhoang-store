import { lineAmount, proportion } from './money'

interface SoldLine {
  productId: string
  /** R9: số lượng đã mua × 1000. */
  quantity: number
  unitPrice: number
  /** Thành tiền của dòng, đã trừ giảm giá dòng. */
  lineTotal: number
  returnedQuantity: number
  /** Thành tiền thực đã ghi ở các phiếu trả còn hiệu lực. */
  returnedAmount: number
}

interface SoldInvoice {
  /** Tổng thành tiền các dòng. */
  subtotal: number
  /** Số phải trả sau giảm giá cả đơn. */
  total: number
  /** Tiền hàng và tiền thực đã hoàn của các phiếu trả còn hiệu lực. */
  returnedSubtotal: number
  returnedTotal: number
  lines: SoldLine[]
}

/**
 * R9: tiền hoàn khi trả một số hàng, dùng chung cho form và máy chủ. Giảm giá dòng và giảm giá cả
 * đơn chia theo tỷ lệ. Lấy số cộng dồn phải đạt trừ số thực đã hoàn, nên trả nhiều lần cho hết hoá
 * đơn thì tổng đúng bằng tổng hoá đơn, kể cả khi một phiếu ở giữa đã bị huỷ.
 * `null` khi có hàng không thuộc hoá đơn hoặc trả quá số còn lại.
 */
export function returnTotals(invoice: SoldInvoice, items: { productId: string; quantity: number }[]) {
  const lines = []
  for (const { productId, quantity } of items) {
    const sold = invoice.lines.find((line) => line.productId === productId)
    if (!sold || quantity <= 0 || quantity > sold.quantity - sold.returnedQuantity) return null
    const due = proportion(sold.lineTotal, sold.returnedQuantity + quantity, sold.quantity)
    const lineTotal = Math.max(0, due - sold.returnedAmount)
    const discount = Math.max(0, lineAmount(sold.unitPrice, quantity) - lineTotal)
    lines.push({ productId, quantity, unitPrice: sold.unitPrice, discount, lineTotal })
  }
  const subtotal = lines.reduce((sum, line) => sum + line.lineTotal, 0)
  const total = refundFor(invoice, subtotal)
  return { lines, subtotal, discount: subtotal - total, total }
}

/**
 * Phần giảm giá cả đơn của phiếu này không âm và không quá phần giảm giá chưa chia; tiền hoàn không
 * quá phần hoá đơn chưa hoàn. Giữ hai giới hạn đó thì phiếu trả cuối cùng luôn khớp đến từng đồng.
 */
function refundFor(invoice: SoldInvoice, subtotal: number): number {
  const { returnedSubtotal, returnedTotal } = invoice
  const due = proportion(invoice.total, returnedSubtotal + subtotal, invoice.subtotal) - returnedTotal
  const discountLeft = invoice.subtotal - invoice.total - (returnedSubtotal - returnedTotal)
  const least = Math.max(0, subtotal - discountLeft)
  const most = Math.min(subtotal, invoice.total - returnedTotal)
  return Math.min(Math.max(due, least), most)
}
