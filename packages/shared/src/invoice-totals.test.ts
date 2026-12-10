import { describe, expect, it } from 'vitest'
import { invoiceTotals, settlePayment } from './invoice-totals'

describe('invoiceTotals', () => {
  it('R9: thành tiền, tạm tính và tổng đều là số nguyên, làm tròn half-up theo dòng', () => {
    const totals = invoiceTotals(
      [
        { quantity: 1500, unitPrice: 3333, discount: 0 },
        { quantity: 2000, unitPrice: 10_000, discount: 1000 },
      ],
      500,
    )

    expect(totals.lines.map((line) => line.lineTotal)).toEqual([5000, 19_000])
    expect(totals).toMatchObject({ subtotal: 24_000, total: 23_500 })
  })

  it('giảm giá quá tay cho ra số âm để nơi gọi từ chối', () => {
    const totals = invoiceTotals([{ quantity: 1000, unitPrice: 1000, discount: 2000 }], 0)

    expect(totals.lines[0]?.lineTotal).toBe(-1000)
    expect(totals.total).toBe(-1000)
  })

  it('giỏ trống có tổng 0', () => {
    expect(invoiceTotals([], 0)).toEqual({ lines: [], subtotal: 0, total: 0 })
  })
})

describe('settlePayment', () => {
  it.each<[string, number | null, number, { paidCash: number; change: number; debt: number }]>([
    ['để trống là khách trả đủ tiền mặt', null, 0, { paidCash: 50_000, change: 0, debt: 0 }],
    ['đưa dư thì có tiền thừa', 100_000, 0, { paidCash: 50_000, change: 50_000, debt: 0 }],
    ['đưa thiếu thì ghi nợ phần còn lại', 20_000, 0, { paidCash: 20_000, change: 0, debt: 30_000 }],
    ['đưa 0 là nợ cả đơn', 0, 0, { paidCash: 0, change: 0, debt: 50_000 }],
    ['chuyển khoản đủ, không đưa tiền mặt', null, 50_000, { paidCash: 0, change: 0, debt: 0 }],
    ['chuyển khoản một phần, trống tiền mặt', null, 30_000, { paidCash: 20_000, change: 0, debt: 0 }],
    ['chuyển khoản kèm tiền mặt dư', 50_000, 30_000, { paidCash: 20_000, change: 30_000, debt: 0 }],
  ])('R9: %s', (_label, cashGiven, transfer, expected) => {
    expect(settlePayment(50_000, { cashGiven, transfer })).toEqual(expected)
  })

  it('chuyển khoản lớn hơn tổng tiền thì không hợp lệ', () => {
    expect(settlePayment(50_000, { cashGiven: null, transfer: 60_000 })).toBeNull()
  })

  it.each([
    [Number.NaN, 0],
    [-1, 0],
    [null, Number.NaN],
    [null, -1],
  ])('số đang gõ dở (%s, %s) thì không hợp lệ', (cashGiven, transfer) => {
    expect(settlePayment(50_000, { cashGiven, transfer })).toBeNull()
  })
})
