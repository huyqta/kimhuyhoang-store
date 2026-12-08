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

// Spike #4: bán thử để kiểm chứng batch + trigger; bỏ khi có tính năng bán hàng thật.
/** Cỡ hoá đơn lớn nhất được đo ở spike. */
const SPIKE_SALE_MAX_LINES = 20

export const SpikeSaleInput = z
  .object({
    id: z.uuidv7(),
    lines: z
      .array(
        z.object({
          productId: z.string().min(1).max(64),
          /** R9: số lượng × 1000. */
          quantityMilli: z.number().int().positive().max(1_000_000_000),
        }),
      )
      .min(1)
      .max(SPIKE_SALE_MAX_LINES),
  })
  .meta({ id: 'SpikeSaleInput' })

export type SpikeSaleInput = z.infer<typeof SpikeSaleInput>

export const SpikeSale = z
  .object({
    id: z.string(),
    /** Unix ms. */
    createdAt: z.number().int(),
  })
  .meta({ id: 'SpikeSale' })

export type SpikeSale = z.infer<typeof SpikeSale>
