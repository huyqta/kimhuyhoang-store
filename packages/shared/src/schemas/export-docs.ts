import { z } from 'zod'
import { DocLineView } from './doc-lines'
import { Id } from './id'
import { PageQuery, pageOf } from './pagination'
import { Amount } from './products'
import { FreeText } from './text-fields'

/** F4: lý do xuất kho (không phải bán). Bắt buộc chọn một. */
export const EXPORT_REASONS = [
  'DISPOSAL',
  'INTERNAL_USE',
  'RETURN_TO_SUPPLIER',
  'STOCKTAKE_SHORTAGE',
] as const

export const ExportReason = z.enum(EXPORT_REASONS)
export type ExportReason = z.infer<typeof ExportReason>

// Một batch D1 chứa hai câu lệnh ghi sổ cho mỗi dòng hàng.
export const EXPORT_MAX_ITEMS = 100
const NOTE_MAX_LENGTH = 500

/** Phiếu xuất luôn hoàn thành ngay khi lưu: F4 không có trạng thái nháp. */
export const CreateExportDocInput = z
  .object({
    /** R13: do trình duyệt sinh (UUID v7) ngay khi mở form. */
    id: Id,
    warehouseId: Id,
    reason: ExportReason,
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
      .max(EXPORT_MAX_ITEMS)
      .refine((items) => new Set(items.map((item) => item.productId)).size === items.length, {
        error: 'Mỗi hàng chỉ xuất hiện một dòng',
      }),
  })
  .meta({ id: 'CreateExportDocInput' })

export type CreateExportDocInput = z.infer<typeof CreateExportDocInput>

export const ExportDoc = z
  .object({
    id: z.string(),
    docNo: z.string(),
    status: z.enum(['DONE', 'CANCELLED']),
    reason: ExportReason,
    warehouseId: z.string(),
    note: z.string(),
    createdBy: z.string(),
    createdAt: z.number().int(),
    items: z.array(DocLineView),
  })
  .meta({ id: 'ExportDoc' })

export type ExportDoc = z.infer<typeof ExportDoc>

export const ExportDocQuery = PageQuery

export type ExportDocQuery = z.infer<typeof ExportDocQuery>

const ExportDocSummary = z.object({
  id: z.string(),
  docNo: z.string(),
  status: z.enum(['DONE', 'CANCELLED']),
  reason: ExportReason,
  warehouseId: z.string(),
  createdAt: z.number().int(),
  itemCount: z.number().int(),
})

export const ExportDocList = pageOf(ExportDocSummary).meta({ id: 'ExportDocList' })

export type ExportDocList = z.infer<typeof ExportDocList>
