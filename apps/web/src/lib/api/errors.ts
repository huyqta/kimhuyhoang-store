import { ErrorResponse } from '@kimhuyhoang/shared'
import { t } from '../../i18n/vi'

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
    /** Mã lỗi nghiệp vụ trong body, khi giao diện phải xử lý riêng một loại lỗi. */
    readonly code?: string,
  ) {
    super(message)
    this.name = 'ApiError'
  }
}

/** Lấy `data` của một lời gọi openapi-fetch; response lỗi thành `ApiError` để TanStack Query bắt. */
export function unwrap<T>({ data, error, response }: { data?: T; error?: unknown; response: Response }): T {
  if (!response.ok) {
    const body = ErrorResponse.safeParse(error)
    if (!body.success) throw new ApiError(response.status, t.errors.unexpected)
    throw new ApiError(response.status, body.data.error.message, body.data.error.code)
  }
  // 204 không có body: khi đó T là `undefined`.
  return data as T
}

/**
 * R13: máy chủ có thể đã lưu mà trình duyệt không biết: mất mạng hoặc lỗi 5xx. Khi gửi lại, 401 và
 * 403 bị từ chối trước khi máy chủ tìm chứng từ cũ nên vẫn chưa biết gì thêm.
 */
export function mayBeSaved(error: Error, isResend: boolean): boolean {
  if (!(error instanceof ApiError) || error.status >= 500) return true
  return isResend && (error.status === 401 || error.status === 403)
}

export const isUnauthenticated = (error: unknown) => error instanceof ApiError && error.status === 401

/** Chữ hiển thị cho một lỗi; lỗi không phải từ API nghĩa là request không tới được máy chủ. */
export const errorMessage = (error: unknown) => (error instanceof ApiError ? error.message : t.errors.network)
