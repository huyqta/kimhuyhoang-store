import { type CreateInvoiceInput, DomainError, ErrorCode, lineAmount } from '@kimhuyhoang/shared'

export type PricedInvoice = ReturnType<typeof priceInvoice>

/** R9: tính tiền hoá đơn bằng số nguyên. Phần chưa trả (`debtAmount`) là nợ của khách. */
export function priceInvoice(input: CreateInvoiceInput) {
  const lines = input.items.map((item) => {
    const lineTotal = lineAmount(item.unitPrice, item.quantity) - item.discount
    if (lineTotal < 0) throw invalid('Giảm giá của dòng lớn hơn tiền hàng')
    return { ...item, lineTotal }
  })
  const subtotal = lines.reduce((sum, line) => sum + line.lineTotal, 0)
  if (!Number.isSafeInteger(subtotal)) throw invalid('Tổng tiền quá lớn')
  const total = subtotal - input.discount
  if (total < 0) throw invalid('Giảm giá lớn hơn tổng tiền hàng')
  const debtAmount = total - input.paidCash - input.paidTransfer
  if (debtAmount < 0) throw invalid('Tiền khách trả lớn hơn tổng tiền')
  // R11: không ghi nợ cho khách lẻ.
  if (debtAmount > 0 && input.customerId === null) {
    throw new DomainError(ErrorCode.DebtCustomerRequired, 'Hãy chọn khách hàng để ghi nợ')
  }
  return { lines, subtotal, total, debtAmount }
}

const invalid = (message: string) => new DomainError(ErrorCode.ValidationError, message)
