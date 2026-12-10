import { type CreateInvoiceInput, DomainError, ErrorCode, invoiceTotals } from '@kimhuyhoang/shared'

export type PricedInvoice = ReturnType<typeof priceInvoice>

/** R9: tính tiền hoá đơn bằng số nguyên. Phần chưa trả (`debtAmount`) là nợ của khách. */
export function priceInvoice(input: CreateInvoiceInput) {
  const { lines, subtotal, total } = invoiceTotals(input.items, input.discount)
  if (lines.some((line) => line.lineTotal < 0)) throw invalid('Giảm giá của dòng lớn hơn tiền hàng')
  if (!Number.isSafeInteger(subtotal)) throw invalid('Tổng tiền quá lớn')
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
