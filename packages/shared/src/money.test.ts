import { describe, expect, it } from 'vitest'
import { formatMoney, lineAmount, parseMoney, sumLineAmounts } from './money'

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

describe('lineAmount', () => {
  it.each([
    [12_000, 1000, 12_000],
    [12_000, 1500, 18_000],
    [333, 500, 167],
    [333, 1, 0],
    [500, 1, 1],
    [0, 5000, 0],
  ])('R9: đơn giá %i × số lượng %i/1000 → %i (half-up)', (unitPrice, quantity, amount) => {
    expect(lineAmount(unitPrice, quantity)).toBe(amount)
  })

  it('R9: tích vượt 2^53 vẫn chính xác', () => {
    expect(lineAmount(999_999_999, 999_999_999)).toBe(999_999_998_000_000)
  })

  it.each([
    [1.5, 1000],
    [1000, 0.5],
    [-1, 1000],
    [1000, -1],
  ])('R9: từ chối đơn giá %d, số lượng %d', (unitPrice, quantity) => {
    expect(() => lineAmount(unitPrice, quantity)).toThrow(RangeError)
  })
})

describe('sumLineAmounts', () => {
  it('R9: cộng thành tiền đã làm tròn của từng dòng', () => {
    const half = { unitPrice: 1, quantity: 500 }
    expect(sumLineAmounts([half, half, { unitPrice: 3000, quantity: 50_000 }])).toBe(150_002)
  })

  it('R9: không có dòng nào thì tổng là 0', () => {
    expect(sumLineAmounts([])).toBe(0)
  })

  it.each([
    ['ô số lượng chưa đọc được', [{ unitPrice: 1000, quantity: Number.NaN }]],
    ['ô đơn giá chưa đọc được', [{ unitPrice: Number.NaN, quantity: 1000 }]],
    ['một dòng quá lớn', [{ unitPrice: Number.MAX_SAFE_INTEGER, quantity: 2000 }]],
    [
      'tổng quá lớn',
      Array.from({ length: 2 }, () => ({ unitPrice: Number.MAX_SAFE_INTEGER, quantity: 1000 })),
    ],
  ])('R9: %s thì chưa có tổng', (_, lines) => {
    expect(sumLineAmounts(lines)).toBeNull()
  })
})
