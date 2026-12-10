import { z } from 'zod'
import { settledDocFields, settledSummaryFields } from './doc-lines'
import { Id } from './id'
import { dateRangeOrder, DocListQuery, pagedOf } from './pagination'
import { Amount } from './products'
import { FreeText } from './text-fields'

// Một batch D1 chứa hai câu lệnh ghi sổ cho mỗi dòng hàng và mỗi kho (trừ nguồn, cộng đích).
export const TRANSFER_MAX_ITEMS = 50
const NOTE_MAX_LENGTH = 500

const TransferDocFields = z.object({
  /** R13: do trình duyệt sinh (UUID v7) ngay khi mở form. */
  id: Id,
  warehouseId: Id,
  toWarehouseId: Id,
  note: FreeText(NOTE_MAX_LENGTH),
  items: z
    .array(
      z.object({
        productId: Id,
        /** R9: số lượng × 1000, luôn dương. */
        quantity: Amount.min(1),
      }),
    )
    .min(1)
    .max(TRANSFER_MAX_ITEMS)
    .refine((items) => new Set(items.map((item) => item.productId)).size === items.length, {
      error: 'Mỗi hàng chỉ xuất hiện một dòng',
    }),
})

const differentWarehouses = {
  error: 'Kho nguồn và kho đích phải khác nhau',
  path: ['toWarehouseId'],
}

/** F4, R7: phiếu chuyển kho hoàn thành ngay khi lưu, không có bước "đang vận chuyển". */
export const CreateTransferDocInput = TransferDocFields.refine(
  (input) => input.warehouseId !== input.toWarehouseId,
  differentWarehouses,
).meta({ id: 'CreateTransferDocInput' })

/** Giá trị form: ID phiếu do trình duyệt sinh riêng nên không nằm trong form. (Zod không cho `omit` sau `refine`.) */
export const TransferDocFormInput = TransferDocFields.omit({ id: true }).refine(
  (input) => input.warehouseId !== input.toWarehouseId,
  differentWarehouses,
)

export type CreateTransferDocInput = z.infer<typeof CreateTransferDocInput>

export const TransferDoc = z
  .object({ ...settledDocFields, toWarehouseId: z.string() })
  .meta({ id: 'TransferDoc' })

export type TransferDoc = z.infer<typeof TransferDoc>

export const TransferDocQuery = DocListQuery.refine(...dateRangeOrder)

export type TransferDocQuery = z.infer<typeof TransferDocQuery>

const TransferDocSummary = z.object({ ...settledSummaryFields, toWarehouseId: z.string() })

export const TransferDocList = pagedOf(TransferDocSummary).meta({ id: 'TransferDocList' })

export type TransferDocList = z.infer<typeof TransferDocList>
