import { z } from 'zod'

export const StoreChoices = z
  .object({
    /** Cửa hàng người dùng được làm việc (Admin: mọi cửa hàng đang hoạt động). */
    items: z.array(z.object({ id: z.string(), code: z.string(), name: z.string() })),
    /** `null` khi chưa chọn. */
    currentStoreId: z.string().nullable(),
  })
  .meta({ id: 'StoreChoices' })

export type StoreChoices = z.infer<typeof StoreChoices>

export const SelectStoreInput = z
  .object({ storeId: z.string().min(1).max(64) })
  .meta({ id: 'SelectStoreInput' })
