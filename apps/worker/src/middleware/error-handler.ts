import type { Hook } from '@hono/zod-openapi'
import { DomainError, ErrorCode, errorBody, newUuid } from '@kimhuyhoang/shared'
import type { Context } from 'hono'
import { HTTPException } from 'hono/http-exception'
import type { AppEnv } from '../env'
import { logError } from '../lib/logger'

// Record đầy đủ: thêm mã lỗi mới mà quên khai báo HTTP status thì không biên dịch được.
const STATUS = {
  [ErrorCode.ValidationError]: 400,
  [ErrorCode.Unauthenticated]: 401,
  [ErrorCode.Forbidden]: 403,
  [ErrorCode.NotFound]: 404,
  [ErrorCode.InsufficientStock]: 409,
  [ErrorCode.OpeningStockExists]: 409,
  [ErrorCode.DebtLimitExceeded]: 409,
  [ErrorCode.DebtCustomerRequired]: 409,
  [ErrorCode.DocumentCompleted]: 409,
  [ErrorCode.DebtPaymentExceeded]: 409,
  [ErrorCode.InvoiceHasPayments]: 409,
  [ErrorCode.InvoiceHasAdjustments]: 409,
  [ErrorCode.DebtAdjustmentExceeded]: 409,
  [ErrorCode.InvoiceHasReturns]: 409,
  [ErrorCode.ReturnQuantityExceeded]: 409,
  [ErrorCode.InvoiceChanged]: 409,
  [ErrorCode.DuplicateBarcode]: 409,
  [ErrorCode.CannotDeactivateSelf]: 409,
  [ErrorCode.CannotModifySelf]: 409,
  [ErrorCode.DuplicateUsername]: 409,
  // Không dùng 401: giao diện coi 401 là mất phiên và đưa về trang đăng nhập.
  [ErrorCode.WrongCurrentPassword]: 409,
  [ErrorCode.DuplicateCategoryName]: 409,
  [ErrorCode.CategoryInUse]: 409,
  [ErrorCode.CategoryCycle]: 409,
  [ErrorCode.DuplicateProductCode]: 409,
  [ErrorCode.ReservedProductCode]: 409,
  [ErrorCode.ProductInUse]: 409,
  [ErrorCode.DuplicateStoreCode]: 409,
  [ErrorCode.WarehouseHasStock]: 409,
  [ErrorCode.DefaultWarehouseRequired]: 409,
  [ErrorCode.WarehouseNotEligible]: 409,
  [ErrorCode.DuplicateCustomerPhone]: 409,
  [ErrorCode.CustomerInUse]: 409,
  [ErrorCode.RateLimited]: 429,
  [ErrorCode.InternalError]: 500,
} as const satisfies Record<ErrorCode, number>

export const validationHook: Hook<unknown, AppEnv, string, unknown> = (result, c) => {
  if (result.success) return
  const body = errorBody(ErrorCode.ValidationError, 'Dữ liệu không hợp lệ', result.error.issues)
  return c.json(body, STATUS[ErrorCode.ValidationError])
}

export function handleError(error: Error, c: Context): Response {
  if (error instanceof DomainError) {
    return c.json(errorBody(error.code, error.message, error.details), STATUS[error.code])
  }
  // Validator của Hono ném HTTPException khi JSON hỏng (400) hoặc sai Content-Type (415).
  if (error instanceof HTTPException && (error.status === 400 || error.status === 415)) {
    const body = errorBody(ErrorCode.ValidationError, 'Dữ liệu không hợp lệ')
    return c.json(body, STATUS[ErrorCode.ValidationError])
  }
  logError({
    requestId: c.req.header('cf-ray') ?? newUuid(),
    method: c.req.method,
    path: c.req.path,
    error: error.stack ?? error.message,
  })
  const body = errorBody(ErrorCode.InternalError, 'Lỗi hệ thống')
  return c.json(body, STATUS[ErrorCode.InternalError])
}
