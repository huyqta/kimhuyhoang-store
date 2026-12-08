import { DomainError, ErrorCode } from '@kimhuyhoang/shared'
import type { BatchItem, BatchResponse } from 'drizzle-orm/batch'
import type { Database } from './client'

export type Statements = [BatchItem<'sqlite'>, ...BatchItem<'sqlite'>[]]

// Chuỗi trong RAISE(ABORT, …) của trigger trùng với mã lỗi.
const TRIGGER_ERRORS = [{ code: ErrorCode.InsufficientStock, message: 'Không đủ tồn kho' }]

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
