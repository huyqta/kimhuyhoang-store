import { describe, expect, it } from 'vitest'
import { formatVnDate, formatVnDateTime, vnDayRange, vnHour, vnMonthRange, toVnDateString } from './time'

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

describe('vnHour', () => {
  it('đọc giờ theo giờ Việt Nam, qua nửa đêm', () => {
    expect(vnHour(Date.UTC(2026, 11, 1, 14))).toBe(21)
    expect(vnHour(Date.UTC(2026, 11, 1, 17))).toBe(0)
  })
})

describe('toVnDateString', () => {
  it('17:00 UTC đã là ngày hôm sau ở Việt Nam', () => {
    expect(toVnDateString(Date.UTC(2026, 11, 31, 16, 59))).toBe('2026-12-31')
    expect(toVnDateString(Date.UTC(2026, 11, 31, 17))).toBe('2027-01-01')
  })
})

describe('vnMonthRange', () => {
  it.each([
    ['giữa tháng', '2026-12-10T05:00:00Z', '2026-12-01', '2026-12-31'],
    // 00:30 ngày 01/03 giờ VN vẫn còn là tháng 2 theo UTC.
    ['sang tháng mới theo giờ Việt Nam', '2027-02-28T17:30:00Z', '2027-03-01', '2027-03-31'],
    ['tháng 2 năm nhuận', '2028-02-15T05:00:00Z', '2028-02-01', '2028-02-29'],
  ])('%s', (_label, now, from, to) => {
    expect(vnMonthRange(Date.parse(now))).toEqual({ from, to })
  })
})
