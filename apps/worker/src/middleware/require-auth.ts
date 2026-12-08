import { DomainError, ErrorCode } from '@kimhuyhoang/shared'
import type { MiddlewareHandler } from 'hono'

// Chưa có phiên đăng nhập nên mọi route không public đều đóng.
export const requireAuth: MiddlewareHandler = () => {
  throw new DomainError(ErrorCode.Unauthenticated, 'Bạn cần đăng nhập')
}
