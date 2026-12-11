import { z } from 'zod'
import { DAY_MS, vnDayRange } from '../time'
import { Id } from './id'
import { dateRangeOrder } from './pagination'

/** Một báo cáo theo kỳ phủ tối đa một năm, nên khối lượng đọc có giới hạn. */
export const REPORT_MAX_DAYS = 366

export const periodFields = {
  /** Ngày giờ Việt Nam, tính cả hai đầu. */
  from: z.iso.date(),
  to: z.iso.date(),
  /** Bỏ trống: mọi cửa hàng. */
  storeId: Id.optional(),
}

const periodLength: [
  check: (period: { from: string; to: string }) => boolean,
  params: { path: string[]; error: string },
] = [
  ({ from, to }) => vnDayRange(to).end - vnDayRange(from).start <= REPORT_MAX_DAYS * DAY_MS,
  { path: ['to'], error: `Kỳ báo cáo tối đa ${String(REPORT_MAX_DAYS)} ngày` },
]

/** Thêm luật của kỳ báo cáo vào một query có `periodFields`. */
export const withPeriodRules = <T extends z.ZodType<{ from: string; to: string }>>(query: T) =>
  query.refine(...dateRangeOrder).refine(...periodLength)
