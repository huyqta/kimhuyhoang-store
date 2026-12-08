/** Mã lỗi dùng chung giữa API và giao diện (docs/conventions/api.md). */
export const ErrorCode = {
  NotFound: 'NOT_FOUND',
} as const

type ErrorCode = (typeof ErrorCode)[keyof typeof ErrorCode]

export function errorBody(code: ErrorCode, message: string) {
  return { error: { code, message } }
}
