import { describe, expect, it } from 'vitest'
import { formatMoney } from './money'

describe('formatMoney', () => {
  it.each([
    [0, '0đ'],
    [500, '500đ'],
    [1000, '1.000đ'],
    [1_250_000, '1.250.000đ'],
    [-1_250_000, '-1.250.000đ'],
  ])('R9: %i → %s', (amount, text) => {
    expect(formatMoney(amount)).toBe(text)
  })

  it.each([0.5, Number.NaN, Number.POSITIVE_INFINITY, 2 ** 53])(
    'R9: từ chối %d vì không phải số nguyên chính xác',
    (amount) => {
      expect(() => formatMoney(amount)).toThrow(RangeError)
    },
  )
})
