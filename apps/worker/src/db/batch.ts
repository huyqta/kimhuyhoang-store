import { DomainError, ErrorCode } from '@kimhuyhoang/shared'
import { getTableName } from 'drizzle-orm'
import type { BatchItem, BatchResponse } from 'drizzle-orm/batch'
import type { SQLiteTable } from 'drizzle-orm/sqlite-core'
import type { Database } from './client'

export type Statements = [BatchItem<'sqlite'>, ...BatchItem<'sqlite'>[]]

// Chuỗi trong RAISE(ABORT, …) của trigger trùng với mã lỗi.
const TRIGGER_ERRORS = [
  { code: ErrorCode.InsufficientStock, message: 'Không đủ tồn kho' },
  { code: ErrorCode.OpeningStockExists, message: 'Hàng đã khai tồn đầu kỳ ở kho này' },
  { code: ErrorCode.ReservedProductCode, message: 'Mã dạng SP + số dành cho mã tự sinh' },
  { code: ErrorCode.DocumentCompleted, message: 'Phiếu đã hoàn thành, không sửa được' },
  { code: ErrorCode.InvoiceHasPayments, message: 'Hoá đơn đã được thu nợ nên không huỷ được' },
  { code: ErrorCode.InvoiceHasReturns, message: 'Hoá đơn còn phiếu trả chưa huỷ; hãy huỷ phiếu trả trước' },
  { code: ErrorCode.InvoiceHasAdjustments, message: 'Hoá đơn đã được điều chỉnh giảm nợ nên không huỷ được' },
]

// Drizzle có thể bọc lỗi D1 nên phải dò cả chuỗi `cause`.
const errorText = (error: unknown): string =>
  error instanceof Error ? `${error.message} ${errorText(error.cause)}` : ''

/** Đoạn chữ trong lỗi ràng buộc của D1 → lỗi nghiệp vụ của riêng thao tác đang chạy. */
type ConstraintErrors = Record<string, () => DomainError>

export const FOREIGN_KEY_FAILED = 'FOREIGN KEY constraint failed'

/** Chạy một batch (R2) và đổi lỗi trigger, lỗi ràng buộc thành lỗi nghiệp vụ. */
export async function runBatch<T extends Statements>(
  db: Database,
  statements: T,
  constraints: ConstraintErrors = {},
): Promise<BatchResponse<T>> {
  try {
    return await db.batch(statements)
  } catch (error) {
    const text = errorText(error)
    const known = TRIGGER_ERRORS.find(({ code }) => text.includes(code))
    if (known) throw new DomainError(known.code, known.message)
    const constraint = Object.entries(constraints).find(([marker]) => text.includes(marker))
    if (constraint) throw constraint[1]()
    throw error
  }
}

export type BatchOnceResult<T extends Statements, E> =
  { replayed: false; results: BatchResponse<T> } | { replayed: true; existing: E }

/**
 * R13: chạy batch của một chứng từ do trình duyệt sinh ID. Gửi lại cùng ID thì câu insert chứng từ
 * trùng khoá chính, cả batch được hoàn tác (không đổi tồn, công nợ, số chứng từ) và `load` đọc
 * chứng từ đã lưu để trả lại. `load` phải lọc theo cửa hàng của người gọi (R12); không thấy gì
 * (ID thuộc chứng từ khác) thì ném lại lỗi gốc, không lộ chứng từ đó.
 */
export async function runBatchOnce<T extends Statements, E>(
  db: Database,
  statements: T,
  options: {
    /** Bảng chứng từ có khoá chính `id`. */
    idTable: SQLiteTable
    load: () => Promise<E | undefined>
    constraints?: ConstraintErrors
  },
): Promise<BatchOnceResult<T, E>> {
  try {
    return { replayed: false, results: await runBatch(db, statements, options.constraints) }
  } catch (error) {
    // Dựa vào định dạng thông báo của SQLite/D1: nâng D1 mà test R13 vỡ thì xem lại dòng này.
    if (!errorText(error).includes(`UNIQUE constraint failed: ${getTableName(options.idTable)}.id`)) {
      throw error
    }
    const existing = await options.load()
    if (existing === undefined) throw error
    return { replayed: true, existing }
  }
}
