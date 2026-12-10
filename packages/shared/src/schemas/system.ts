import { z } from 'zod'

export const Health = z.object({
  version: z.string(),
  /** Unix ms. */
  time: z.number().int(),
})

export const DbCheck = z
  .object({
    /** Số lần đã ghi. */
    count: z.number().int().nonnegative(),
    /** Unix ms của lần ghi gần nhất; null khi chưa ghi. */
    checkedAt: z.number().int().nullable(),
  })
  // `id` thành component trong OpenAPI, các route cùng trỏ tới bằng $ref.
  .meta({ id: 'DbCheck' })

export type DbCheck = z.infer<typeof DbCheck>
