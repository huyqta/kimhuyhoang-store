import { z } from 'zod'
import { settledDocFields, settledSummaryFields } from './doc-lines'
import { Id } from './id'
import { dateRangeOrder, DocListQuery, pagedOf } from './pagination'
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

// Giới hạn cỡ một chứng từ: CPU và số dòng ghi D1 của một request.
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

export const ExportDoc = z.object({ ...settledDocFields, reason: ExportReason }).meta({ id: 'ExportDoc' })

export type ExportDoc = z.infer<typeof ExportDoc>

export const ExportDocQuery = DocListQuery.refine(...dateRangeOrder)

export type ExportDocQuery = z.infer<typeof ExportDocQuery>

const ExportDocSummary = z.object({ ...settledSummaryFields, reason: ExportReason })

export const ExportDocList = pagedOf(ExportDocSummary).meta({ id: 'ExportDocList' })

export type ExportDocList = z.infer<typeof ExportDocList>
