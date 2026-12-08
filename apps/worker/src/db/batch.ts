import { DomainError, ErrorCode } from '@kimhuyhoang/shared'
import type { BatchItem, BatchResponse } from 'drizzle-orm/batch'
import type { Database } from './client'

export type Statements = [BatchItem<'sqlite'>, ...BatchItem<'sqlite'>[]]

// Chuỗi trong RAISE(ABORT, …) của trigger trùng với mã lỗi.
const TRIGGER_ERRORS = [{ code: ErrorCode.InsufficientStock, message: 'Không đủ tồn kho' }]

// Drizzle có thể bọc lỗi D1 nên phải dò cả chuỗi `cause`.
const errorText = (error: unknown): string =>
  error instanceof Error ? `${error.message} ${errorText(error.cause)}` : ''

/** Chạy một batch (R2) và đổi lỗi trigger thành lỗi nghiệp vụ. */
export async function runBatch<T extends Statements>(db: Database, statements: T): Promise<BatchResponse<T>> {
  try {
    return await db.batch(statements)
  } catch (error) {
    const text = errorText(error)
    const known = TRIGGER_ERRORS.find(({ code }) => text.includes(code))
    if (known) throw new DomainError(known.code, known.message)
    throw error
  }
}
