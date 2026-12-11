import { z } from 'zod'
import { DocCancellation } from './cancel-doc'
import { DocLineView } from './doc-lines'
import { Id } from './id'
import { dateRangeOrder, DocListQuery, pagedOf } from './pagination'
import { Amount } from './products'
import { FreeText } from './text-fields'

/** F3: lý do nhập kho. */
export const IMPORT_REASONS = ['PURCHASE', 'CUSTOMER_RETURN', 'STOCKTAKE_SURPLUS', 'OPENING_STOCK'] as const

export const ImportReason = z.enum(IMPORT_REASONS)
export type ImportReason = z.infer<typeof ImportReason>

/** R6: chỉ nhập mua và tồn đầu kỳ có đơn giá thật nên mới đổi giá vốn bình quân. */
export const COSTED_IMPORT_REASONS: readonly ImportReason[] = ['PURCHASE', 'OPENING_STOCK']

// Giới hạn cỡ một chứng từ: CPU và số dòng ghi D1 của một request.
export const IMPORT_MAX_ITEMS = 100
const SUPPLIER_MAX_LENGTH = 100
const NOTE_MAX_LENGTH = 500

const ImportDocStatus = z.enum(['DRAFT', 'DONE', 'CANCELLED'])

const ImportItemInput = z.object({
  productId: Id,
  /** R9: số lượng × 1000, luôn dương. */
  quantity: Amount.min(1),
  /** R9: đơn giá nhập, VNĐ. */
  unitPrice: Amount,
})

/** Nội dung phiếu nhập; form gửi đủ các trường này mỗi lần lưu. */
export const ImportDocContent = z.object({
  warehouseId: Id,
  reason: ImportReason,
  /** Nhập tự do; chuỗi rỗng là không có. */
  supplierName: FreeText(SUPPLIER_MAX_LENGTH),
  note: FreeText(NOTE_MAX_LENGTH),
  items: z
    .array(ImportItemInput)
    .min(1)
    .max(IMPORT_MAX_ITEMS)
    .refine((items) => new Set(items.map((item) => item.productId)).size === items.length, {
      error: 'Mỗi hàng chỉ xuất hiện một dòng',
    }),
  /** `DONE`: lưu và hoàn thành trong cùng một lần (cộng tồn, cập nhật giá vốn). */
  status: z.enum(['DRAFT', 'DONE']),
})

export type ImportDocContent = z.infer<typeof ImportDocContent>

/** R13: `id` do trình duyệt sinh (UUID v7) ngay khi mở form. */
export const CreateImportDocInput = ImportDocContent.extend({ id: Id }).meta({
  id: 'CreateImportDocInput',
})

export type CreateImportDocInput = z.infer<typeof CreateImportDocInput>

/** Chỉ phiếu nháp mới sửa được (R5). */
export const UpdateImportDocInput = ImportDocContent.meta({ id: 'UpdateImportDocInput' })

export type UpdateImportDocInput = z.infer<typeof UpdateImportDocInput>

export const ImportDoc = z
  .object({
    id: z.string(),
    docNo: z.string(),
    status: ImportDocStatus,
    reason: ImportReason,
    warehouseId: z.string(),
    supplierName: z.string(),
    note: z.string(),
    createdBy: z.string(),
    createdAt: z.number().int(),
    cancellation: DocCancellation,
    items: z.array(DocLineView.extend({ unitPrice: z.number().int() })),
  })
  .meta({ id: 'ImportDoc' })

export type ImportDoc = z.infer<typeof ImportDoc>

export const ImportDocQuery = DocListQuery.extend({ status: ImportDocStatus.optional() }).refine(
  ...dateRangeOrder,
)

export type ImportDocQuery = z.infer<typeof ImportDocQuery>

const ImportDocSummary = z.object({
  id: z.string(),
  docNo: z.string(),
  status: ImportDocStatus,
  reason: ImportReason,
  warehouseId: z.string(),
  supplierName: z.string(),
  createdAt: z.number().int(),
  itemCount: z.number().int(),
})

export const ImportDocList = pagedOf(ImportDocSummary).meta({ id: 'ImportDocList' })

export type ImportDocList = z.infer<typeof ImportDocList>
