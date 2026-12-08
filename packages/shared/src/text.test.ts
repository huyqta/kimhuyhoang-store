import { describe, expect, it } from 'vitest'
import { normalizeVietnamese } from './text'

describe('normalizeVietnamese', () => {
  it.each([
    ['Bút Bi Thiên Long', 'but bi thien long'],
    ['ĐƯỜNG đỏ', 'duong do'],
    ['Nước mắm Ớt 500ml', 'nuoc mam ot 500ml'],
    ['', ''],
  ])('bỏ dấu và viết thường: %j → %j', (input, expected) => {
    expect(normalizeVietnamese(input)).toBe(expected)
  })

  it('chuỗi gõ kiểu tổ hợp (NFD) cho cùng kết quả', () => {
    expect(normalizeVietnamese('Sữa'.normalize('NFD'))).toBe('sua')
  })
})
