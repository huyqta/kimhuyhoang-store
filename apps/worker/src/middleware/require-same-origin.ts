import { DomainError, ErrorCode } from '@kimhuyhoang/shared'
import type { MiddlewareHandler } from 'hono'

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS'])

// Chống CSRF: trình duyệt luôn gửi Origin cho request ghi khác nguồn. Không có Origin thì
// không phải trình duyệt, nên không có cookie của người dùng để lợi dụng.
export const requireSameOrigin: MiddlewareHandler = async (c, next) => {
  const origin = c.req.header('origin')
  if (!SAFE_METHODS.has(c.req.method) && origin && origin !== new URL(c.req.url).origin) {
    throw new DomainError(ErrorCode.Forbidden, 'Nguồn yêu cầu không hợp lệ')
  }
  await next()
}
