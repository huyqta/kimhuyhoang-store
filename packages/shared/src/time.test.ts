import { describe, expect, it } from 'vitest'
import { vnDayRange } from './time'

describe('vnDayRange', () => {
  it('lấy trọn ngày theo giờ Việt Nam, đầu bao gồm, cuối loại trừ', () => {
    expect(vnDayRange('2026-12-01')).toEqual({
      start: Date.UTC(2026, 10, 30, 17),
      end: Date.UTC(2026, 11, 1, 17),
    })
  })

  it('hai ngày liền nhau nối khít nhau, kể cả qua năm', () => {
    expect(vnDayRange('2026-12-31').end).toBe(vnDayRange('2027-01-01').start)
  })
})
