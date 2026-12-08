import { z } from 'zod'

const PAGE_LIMIT_DEFAULT = 50
const PAGE_LIMIT_MAX = 200

export const PageQuery = z.object({
  limit: z.coerce.number().int().min(1).max(PAGE_LIMIT_MAX).default(PAGE_LIMIT_DEFAULT),
  /** `nextCursor` của trang trước; client không tự dựng. */
  cursor: z.string().min(1).max(256).optional(),
})

export type PageQuery = z.infer<typeof PageQuery>

export const pageOf = <Item extends z.ZodType>(item: Item) =>
  z.object({
    items: z.array(item),
    /** `null` khi đã hết. */
    nextCursor: z.string().nullable(),
  })

/** Ngày theo giờ Việt Nam, tính cả hai đầu; đổi ra Unix ms bằng `vnDayRange`. */
export const DateRangeQuery = z
  .object({ from: z.iso.date().optional(), to: z.iso.date().optional() })
  // `YYYY-MM-DD` so sánh chuỗi đúng thứ tự thời gian.
  .refine(({ from, to }) => !from || !to || from <= to, { path: ['to'], error: 'to phải từ from trở đi' })
