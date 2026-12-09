import { z } from 'zod'
import { ErrorCode } from '../errors'
import { CreateProductInput } from './products'

/** Số dòng mỗi lần gửi: giữ mỗi request nhỏ vì Worker chỉ có 10 ms CPU. */
export const PRODUCT_IMPORT_CHUNK_SIZE = 200

/** Chặn file quá lớn làm cạn hạn mức ghi mỗi ngày của D1. */
export const PRODUCT_IMPORT_MAX_ROWS = 5000

// R13: trình duyệt sinh id trước, gửi lại cùng một dòng không tạo thêm hàng.
export const ProductImportRow = CreateProductInput.extend({ id: z.uuidv7() }).meta({
  id: 'ProductImportRow',
})

export type ProductImportRow = z.infer<typeof ProductImportRow>

export const ProductImportInput = z
  .object({ rows: z.array(ProductImportRow).min(1).max(PRODUCT_IMPORT_CHUNK_SIZE) })
  // Hai dòng cùng id thì một dòng bị bỏ mà vẫn được báo là đã nhập.
  .refine(({ rows }) => new Set(rows.map((row) => row.id)).size === rows.length, {
    error: 'Hai dòng trùng id',
  })
  .meta({ id: 'ProductImportInput' })

export type ProductImportInput = z.infer<typeof ProductImportInput>

export const ProductImportResult = z
  .object({
    /** Các dòng không ghi được; dòng không có ở đây là đã lưu. */
    failed: z.array(
      z.object({
        id: z.string(),
        /** `NOT_FOUND`: nhóm hàng không còn. */
        reason: z.enum([ErrorCode.DuplicateProductCode, ErrorCode.DuplicateBarcode, ErrorCode.NotFound]),
      }),
    ),
  })
  .meta({ id: 'ProductImportResult' })

export type ProductImportResult = z.infer<typeof ProductImportResult>
