import { describe, expect, it } from 'vitest'
import { formatCount } from './digits'

describe('formatCount', () => {
  it.each([
    [0, '0'],
    [7, '7'],
    [999, '999'],
    [1000, '1.000'],
    [2134, '2.134'],
    [1_250_000, '1.250.000'],
  ])('chấm ngăn hàng nghìn: %d → %j', (count, expected) => {
    expect(formatCount(count)).toBe(expected)
  })

  it.each([-1, 1.5, Number.NaN, Number.MAX_SAFE_INTEGER + 1])('từ chối số đếm không hợp lệ: %d', (count) => {
    expect(() => formatCount(count)).toThrow(RangeError)
  })
})
