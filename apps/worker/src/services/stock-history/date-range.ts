import { vnDayRange } from '@kimhuyhoang/shared'

/** Khoảng Unix ms `[start, end)` của khoảng ngày giờ Việt Nam; thiếu đầu nào thì mở đầu đó. */
export function dayWindow({ from, to }: { from?: string | undefined; to?: string | undefined }) {
  return {
    start: from ? vnDayRange(from).start : undefined,
    end: to ? vnDayRange(to).end : undefined,
  }
}
