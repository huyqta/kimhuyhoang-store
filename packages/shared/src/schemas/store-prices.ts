import { z } from 'zod'
import { Id } from './id'
import { Amount } from './products'

// Một gia đình chỉ có vài cửa hàng; chặn mảng dài bất thường.
const MAX_STORES = 200

export const StorePrices = z
  .object({
    /** Chỉ các cửa hàng có giá riêng. */
    items: z.array(z.object({ storeId: z.string(), salePrice: z.number().int() })),
  })
  .meta({ id: 'StorePrices' })

export type StorePrices = z.infer<typeof StorePrices>

export const UpdateStorePricesInput = z
  .object({
    /** Cửa hàng không có trong danh sách được giữ nguyên. */
    prices: z
      .array(
        z.object({
          storeId: Id,
          /** R9: VNĐ. `null`: bỏ giá riêng, quay về giá chung. */
          salePrice: Amount.nullable(),
        }),
      )
      .min(1)
      .max(MAX_STORES)
      .refine((prices) => new Set(prices.map((price) => price.storeId)).size === prices.length, {
        error: 'Mỗi cửa hàng chỉ xuất hiện một lần',
      }),
  })
  .meta({ id: 'UpdateStorePricesInput' })

export type UpdateStorePricesInput = z.infer<typeof UpdateStorePricesInput>
