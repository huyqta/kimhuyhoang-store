import { z } from 'zod'
import { Id } from './id'
import { pageOf } from './pagination'
import { FreeText, RecordName } from './text-fields'

/** Form sửa gửi đủ các trường này; API cho phép gửi một phần (`UpdateWarehouseInput`). */
export const WarehouseProfile = z.object({
  name: RecordName,
  address: FreeText(255),
  /** R3: bật thì kho này được bán, xuất quá tồn. */
  allowNegativeStock: z.boolean(),
})

export type WarehouseProfile = z.infer<typeof WarehouseProfile>

export const CreateWarehouseInput = WarehouseProfile.extend({
  /** `null`: kho tổng. */
  storeId: Id.nullable(),
}).meta({ id: 'CreateWarehouseInput' })

export type CreateWarehouseInput = z.infer<typeof CreateWarehouseInput>

// Kho không chuyển cửa hàng nên không có `storeId`.
export const UpdateWarehouseInput = WarehouseProfile.partial()
  .refine((input) => Object.keys(input).length > 0, { error: 'Không có gì để sửa' })
  .meta({ id: 'UpdateWarehouseInput' })

export type UpdateWarehouseInput = z.infer<typeof UpdateWarehouseInput>

export const Warehouse = z
  .object({
    id: z.string(),
    storeId: z.string().nullable(),
    name: z.string(),
    address: z.string(),
    isDefaultForStore: z.boolean(),
    allowNegativeStock: z.boolean(),
    isActive: z.boolean(),
  })
  .meta({ id: 'Warehouse' })

export type Warehouse = z.infer<typeof Warehouse>

export const WarehouseList = pageOf(Warehouse).meta({ id: 'WarehouseList' })

export type WarehouseList = z.infer<typeof WarehouseList>
