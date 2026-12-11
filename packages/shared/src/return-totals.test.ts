import { describe, expect, it } from 'vitest'
import { proportion } from './money'
import { returnTotals } from './return-totals'

const line = (productId: string, quantity: number, unitPrice: number, lineTotal: number) => ({
  productId,
  quantity,
  unitPrice,
  lineTotal,
  returnedQuantity: 0,
})

/** Hai món 100.000đ, giảm giá cả đơn 20.000đ. */
const discounted = {
  subtotal: 200_000,
  total: 180_000,
  returnedSubtotal: 0,
  lines: [line('a', 1000, 100_000, 100_000), line('b', 1000, 100_000, 100_000)],
}

describe('returnTotals', () => {
  it('R9: giảm giá cả đơn chia theo tỷ lệ', () => {
    expect(returnTotals(discounted, [{ productId: 'a', quantity: 1000 }])).toEqual({
      lines: [{ productId: 'a', quantity: 1000, unitPrice: 100_000, discount: 0, lineTotal: 100_000 }],
      subtotal: 100_000,
      discount: 10_000,
      total: 90_000,
    })
  })

  it('R9: giảm giá dòng chia theo số lượng trả', () => {
    const invoice = {
      subtotal: 25_000,
      total: 25_000,
      returnedSubtotal: 0,
      lines: [line('a', 3000, 10_000, 25_000)],
    }

    expect(returnTotals(invoice, [{ productId: 'a', quantity: 1000 }])?.lines).toEqual([
      { productId: 'a', quantity: 1000, unitPrice: 10_000, discount: 1667, lineTotal: 8333 },
    ])
  })

  it('R9: trả từng cái cho hết thì tổng tiền hoàn đúng bằng tổng hoá đơn', () => {
    const sold = line('a', 3000, 3333, 9999)
    let returnedSubtotal = 0
    let refunded = 0

    for (const returnedQuantity of [0, 1000, 2000]) {
      const result = returnTotals(
        { subtotal: 9999, total: 9000, returnedSubtotal, lines: [{ ...sold, returnedQuantity }] },
        [{ productId: 'a', quantity: 1000 }],
      )
      returnedSubtotal += result?.subtotal ?? 0
      refunded += result?.total ?? 0
    }

    expect(returnedSubtotal).toBe(9999)
    expect(refunded).toBe(9000)
  })

  it('đơn giảm hết còn 0đ thì hoàn 0đ', () => {
    const free = { subtotal: 0, total: 0, returnedSubtotal: 0, lines: [line('a', 1000, 0, 0)] }

    expect(returnTotals(free, [{ productId: 'a', quantity: 1000 }])?.total).toBe(0)
  })

  it.each([
    ['quá số đã mua', 'a', 1001],
    ['hàng không có trên hoá đơn', 'c', 1000],
    ['số lượng 0', 'a', 0],
  ])('trả về null khi %s', (_, productId, quantity) => {
    expect(returnTotals(discounted, [{ productId, quantity }])).toBeNull()
  })

  it('trả về null khi vượt số còn lại sau các lần trả trước', () => {
    const invoice = { ...discounted, lines: [{ ...line('a', 2000, 1, 2), returnedQuantity: 1500 }] }

    expect(returnTotals(invoice, [{ productId: 'a', quantity: 1000 }])).toBeNull()
  })
})

describe('proportion', () => {
  it('R9: làm tròn half-up', () => {
    expect(proportion(5, 1, 2)).toBe(3)
    expect(proportion(10, 1, 3)).toBe(3)
  })

  it('R9: từ chối số lẻ, số âm và phần lớn hơn tổng', () => {
    expect(() => proportion(1.5, 1, 2)).toThrow(RangeError)
    expect(() => proportion(1, -1, 2)).toThrow(RangeError)
    expect(() => proportion(1, 3, 2)).toThrow(RangeError)
  })
})
