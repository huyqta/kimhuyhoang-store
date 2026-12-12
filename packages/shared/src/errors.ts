/** Mã lỗi dùng chung giữa API và giao diện (docs/conventions/api.md). */
export const ErrorCode = {
  ValidationError: 'VALIDATION_ERROR',
  Unauthenticated: 'UNAUTHENTICATED',
  Forbidden: 'FORBIDDEN',
  NotFound: 'NOT_FOUND',
  InsufficientStock: 'INSUFFICIENT_STOCK',
  OpeningStockExists: 'OPENING_STOCK_EXISTS',
  DebtLimitExceeded: 'DEBT_LIMIT_EXCEEDED',
  DebtCustomerRequired: 'DEBT_CUSTOMER_REQUIRED',
  DocumentCompleted: 'DOCUMENT_COMPLETED',
  DebtPaymentExceeded: 'DEBT_PAYMENT_EXCEEDED',
  InvoiceHasPayments: 'INVOICE_HAS_PAYMENTS',
  InvoiceHasReturns: 'INVOICE_HAS_RETURNS',
  InvoiceHasAdjustments: 'INVOICE_HAS_ADJUSTMENTS',
  DebtAdjustmentExceeded: 'DEBT_ADJUSTMENT_EXCEEDED',
  ReturnQuantityExceeded: 'RETURN_QUANTITY_EXCEEDED',
  InvoiceChanged: 'INVOICE_CHANGED',
  DuplicateBarcode: 'DUPLICATE_BARCODE',
  CannotDeactivateSelf: 'CANNOT_DEACTIVATE_SELF',
  CannotModifySelf: 'CANNOT_MODIFY_SELF',
  DuplicateUsername: 'DUPLICATE_USERNAME',
  WrongCurrentPassword: 'WRONG_CURRENT_PASSWORD',
  DuplicateCategoryName: 'DUPLICATE_CATEGORY_NAME',
  CategoryInUse: 'CATEGORY_IN_USE',
  CategoryCycle: 'CATEGORY_CYCLE',
  DuplicateProductCode: 'DUPLICATE_PRODUCT_CODE',
  ReservedProductCode: 'RESERVED_PRODUCT_CODE',
  ProductInUse: 'PRODUCT_IN_USE',
  DuplicateStoreCode: 'DUPLICATE_STORE_CODE',
  WarehouseHasStock: 'WAREHOUSE_HAS_STOCK',
  DefaultWarehouseRequired: 'DEFAULT_WAREHOUSE_REQUIRED',
  WarehouseNotEligible: 'WAREHOUSE_NOT_ELIGIBLE',
  DuplicateCustomerPhone: 'DUPLICATE_CUSTOMER_PHONE',
  CustomerInUse: 'CUSTOMER_IN_USE',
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
