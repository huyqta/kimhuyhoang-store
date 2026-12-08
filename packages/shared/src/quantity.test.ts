import { describe, expect, it } from 'vitest'
import { formatQuantity, parseQuantity } from './quantity'

describe('formatQuantity', () => {
  it.each([
    [0, '0'],
    [1, '0,001'],
    [1500, '1,5'],
    [1050, '1,05'],
    [1_000_000, '1.000'],
    [-2500, '-2,5'],
  ])('R9: %i → %s', (milli, text) => {
    expect(formatQuantity(milli)).toBe(text)
  })

  it.each([0.5, Number.NaN, 2 ** 53])('R9: từ chối %d vì không phải số nguyên chính xác', (milli) => {
    expect(() => formatQuantity(milli)).toThrow(RangeError)
  })
})

describe('parseQuantity', () => {
  it.each([
    ['0', 0],
    [' 1,5 ', 1500],
    ['0,001', 1],
    ['1.000', 1_000_000],
    ['1000', 1_000_000],
    ['12.345,67', 12_345_670],
  ])('R9: "%s" → %i', (text, milli) => {
    expect(parseQuantity(text)).toBe(milli)
  })

  it.each(['', 'abc', '-1', '1.5', '1,2345', '1,', ',5', '10000000000000'])('từ chối "%s"', (text) => {
    expect(parseQuantity(text)).toBeNull()
  })
})
