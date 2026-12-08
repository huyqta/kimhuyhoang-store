import { describe, expect, it } from 'vitest'
import { formatMoney, parseMoney } from './money'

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

describe('parseMoney', () => {
  it.each([
    ['0', 0],
    [' 125000 ', 125_000],
    ['1.250.000', 1_250_000],
  ])('R9: "%s" → %i', (text, amount) => {
    expect(parseMoney(text)).toBe(amount)
  })

  it.each(['', 'abc', '-1', '1,5', '1.25', '99999999999999999999'])('từ chối "%s"', (text) => {
    expect(parseMoney(text)).toBeNull()
  })
})
