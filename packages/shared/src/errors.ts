import type { ErrorResponse } from './schemas/error'

/** Mã lỗi dùng chung giữa API và giao diện (docs/conventions/api.md). */
export const ErrorCode = {
  ValidationError: 'VALIDATION_ERROR',
  Unauthenticated: 'UNAUTHENTICATED',
  Forbidden: 'FORBIDDEN',
  NotFound: 'NOT_FOUND',
  InsufficientStock: 'INSUFFICIENT_STOCK',
  CannotDeactivateSelf: 'CANNOT_DEACTIVATE_SELF',
  RateLimited: 'RATE_LIMITED',
  InternalError: 'INTERNAL_ERROR',
} as const

export type ErrorCode = (typeof ErrorCode)[keyof typeof ErrorCode]

/** Lỗi nghiệp vụ do service ném; error handler của API chuyển thành HTTP. */
export class DomainError extends Error {
  constructor(
    readonly code: ErrorCode,
    message: string,
    readonly details?: unknown,
  ) {
    super(message)
    this.name = 'DomainError'
  }
}

export function errorBody(code: ErrorCode, message: string, details?: unknown): ErrorResponse {
  return { error: { code, message, ...(details === undefined ? {} : { details }) } }
}
