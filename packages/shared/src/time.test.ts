import { describe, expect, it } from 'vitest'
import { formatVnDate, formatVnDateTime, vnDayRange } from './time'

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

describe('formatVnDate / formatVnDateTime', () => {
  it('17:00 UTC đã là ngày hôm sau ở Việt Nam', () => {
    expect(formatVnDate(Date.UTC(2026, 11, 31, 16, 59))).toBe('31/12/2026')
    expect(formatVnDate(Date.UTC(2026, 11, 31, 17))).toBe('01/01/2027')
  })

  it('thêm giờ và phút hai chữ số, đồng hồ 24 giờ', () => {
    expect(formatVnDateTime(Date.UTC(2026, 2, 5, 1, 7))).toBe('05/03/2026 08:07')
    expect(formatVnDateTime(Date.UTC(2026, 2, 5, 16, 30))).toBe('05/03/2026 23:30')
  })
})
