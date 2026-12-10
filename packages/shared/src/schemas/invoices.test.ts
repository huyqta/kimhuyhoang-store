import { describe, expect, it } from 'vitest'
import { newUuid } from '../uuid'
import { CreateInvoiceInput } from './invoices'

const item = { productId: 'p1', quantity: 1000, unitPrice: 5000, discount: 0 }
const valid = {
  id: newUuid(),
  customerId: null,
  items: [item],
  discount: 0,
  paidCash: 5000,
  paidTransfer: 0,
}

describe('CreateInvoiceInput', () => {
  it('nhận hoá đơn khách lẻ không ghi ngày bán', () => {
    expect(CreateInvoiceInput.safeParse(valid).success).toBe(true)
  })

  it.each([
    ['R13: id không phải UUID v7', { id: 'abc' }],
    ['không có dòng hàng', { items: [] }],
    ['một hàng xuất hiện hai dòng', { items: [item, item] }],
    ['R9: số lượng bằng 0', { items: [{ ...item, quantity: 0 }] }],
    ['R9: đơn giá lẻ đồng', { items: [{ ...item, unitPrice: 0.5 }] }],
    ['R9: tiền trả âm', { paidCash: -1 }],
    ['ngày bán sai định dạng', { soldDate: '10/12/2026' }],
  ])('từ chối: %s', (_label, change) => {
    expect(CreateInvoiceInput.safeParse({ ...valid, ...change }).success).toBe(false)
  })
})
