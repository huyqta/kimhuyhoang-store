/** Việt Nam (Asia/Ho_Chi_Minh) là UTC+7 quanh năm, không có giờ mùa hè. */
const VN_OFFSET = '+07:00'
const VN_OFFSET_MS = 7 * 3_600_000
const DAY_MS = 86_400_000

/** Khoảng Unix ms `[start, end)` của một ngày `YYYY-MM-DD` theo giờ Việt Nam. */
export function vnDayRange(date: string): { start: number; end: number } {
  const start = Date.parse(`${date}T00:00:00${VN_OFFSET}`)
  return { start, end: start + DAY_MS }
}

/** Unix ms → `dd/mm/yyyy HH:mm` theo giờ Việt Nam, không phụ thuộc múi giờ của máy. */
export function formatVnDateTime(timestamp: number): string {
  // Dịch +7 giờ rồi đọc chuỗi ISO (UTC) để lấy đúng các thành phần của giờ Việt Nam.
  const iso = new Date(timestamp + VN_OFFSET_MS).toISOString()
  return `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)} ${iso.slice(11, 16)}`
}

/** Unix ms → `dd/mm/yyyy` theo giờ Việt Nam. */
export function formatVnDate(timestamp: number): string {
  return formatVnDateTime(timestamp).slice(0, 10)
}
