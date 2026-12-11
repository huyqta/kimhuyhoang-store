import { z } from 'zod'

const PAGE_LIMIT_DEFAULT = 50
/** Cỡ trang lớn nhất của API danh sách. */
export const PAGE_LIMIT_MAX = 200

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

const PAGE_SIZE_DEFAULT = 50
/** Cỡ trang lớn nhất của danh sách phân trang theo trang. */
export const PAGE_SIZE_MAX = 100
const PAGE_NUMBER_MAX = 10_000

/** ADR 0008: phân trang theo trang cho danh sách chứng từ. Danh mục dùng `PageQuery` (cursor). */
export const PageNumberQuery = z.object({
  page: z.coerce.number().int().min(1).max(PAGE_NUMBER_MAX).default(1),
  pageSize: z.coerce.number().int().min(1).max(PAGE_SIZE_MAX).default(PAGE_SIZE_DEFAULT),
  order: z.enum(['asc', 'desc']).default('desc'),
})

export const pagedOf = <Item extends z.ZodType>(item: Item) =>
  z.object({
    items: z.array(item),
    /** Số dòng khớp bộ lọc, tính trước khi phân trang. */
    total: z.number().int(),
    page: z.number().int(),
    pageSize: z.number().int(),
  })

/** Ngày theo giờ Việt Nam, tính cả hai đầu; đổi ra Unix ms bằng `vnDayRange`. */
export const dateRangeFields = { from: z.iso.date().optional(), to: z.iso.date().optional() }

/** Đối số cho `.refine` của schema có `dateRangeFields`; `YYYY-MM-DD` so sánh chuỗi đúng thứ tự thời gian. */
export const dateRangeOrder: [
  check: (range: { from?: string | undefined; to?: string | undefined }) => boolean,
  params: { path: string[]; error: string },
] = [({ from, to }) => !from || !to || from <= to, { path: ['to'], error: 'to phải từ from trở đi' }]

export const DateRangeQuery = z.object(dateRangeFields).refine(...dateRangeOrder)

/** Cột được sắp xếp của danh sách phiếu kho: mỗi cột phải có index (ADR 0008). */
export const DocSort = z.enum(['createdAt', 'docNo'])

export type DocSort = z.infer<typeof DocSort>

/** Phần chung của query danh sách phiếu kho; schema của từng loại thêm bộ lọc riêng rồi `.refine(...dateRangeOrder)`. */
export const DocListQuery = PageNumberQuery.extend({ ...dateRangeFields, sort: DocSort.default('createdAt') })
