/** Việt Nam là UTC+7 quanh năm, không có giờ mùa hè. */
const VN_OFFSET = '+07:00'
const DAY_MS = 86_400_000

/** Khoảng Unix ms `[start, end)` của một ngày `YYYY-MM-DD` theo giờ Việt Nam. */
export function vnDayRange(date: string): { start: number; end: number } {
  const start = Date.parse(`${date}T00:00:00${VN_OFFSET}`)
  return { start, end: start + DAY_MS }
}
