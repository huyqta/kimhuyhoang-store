import { z } from 'zod'
import { pageOf } from './pagination'
import { FreeText, RecordName } from './text-fields'

/** Mã đi vào số chứng từ, ví dụ `HD-CH01-000123` (R8). */
export const STORE_CODE_PATTERN = /^[A-Z0-9]{2,10}$/

/** Form sửa gửi đủ các trường này; API cho phép gửi một phần (`UpdateStoreInput`). */
export const StoreProfile = z.object({
  name: RecordName,
  address: FreeText(255),
  phone: FreeText(20),
  /** Dòng in cuối hoá đơn. */
  receiptFooter: FreeText(500),
})

export type StoreProfile = z.infer<typeof StoreProfile>

export const CreateStoreInput = StoreProfile.extend({
  code: z.string().trim().toUpperCase().regex(STORE_CODE_PATTERN),
  /** Kho bán hàng mặc định, tạo cùng cửa hàng. */
  warehouseName: RecordName,
}).meta({ id: 'CreateStoreInput' })

export type CreateStoreInput = z.infer<typeof CreateStoreInput>

// Mã không đổi được sau khi tạo nên không có ở đây.
export const UpdateStoreInput = StoreProfile.partial()
  .refine((input) => Object.keys(input).length > 0, { error: 'Không có gì để sửa' })
  .meta({ id: 'UpdateStoreInput' })

export type UpdateStoreInput = z.infer<typeof UpdateStoreInput>

export const Store = z
  .object({
    id: z.string(),
    code: z.string(),
    name: z.string(),
    address: z.string(),
    phone: z.string(),
    receiptFooter: z.string(),
    isActive: z.boolean(),
  })
  .meta({ id: 'Store' })

export type Store = z.infer<typeof Store>

export const StoreList = pageOf(Store).meta({ id: 'StoreList' })

export type StoreList = z.infer<typeof StoreList>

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
