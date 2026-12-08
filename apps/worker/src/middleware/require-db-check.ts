import { DomainError, ErrorCode } from '@kimhuyhoang/shared'
import type { MiddlewareHandler } from 'hono'
import type { AppEnv } from '../env'

// Endpoint thử D1 ghi dữ liệu mà không cần đăng nhập nên mặc định đóng (404 như không tồn tại).
export const requireDbCheck: MiddlewareHandler<AppEnv> = async (c, next) => {
  if (c.env.DB_CHECK_ENABLED !== '1') throw new DomainError(ErrorCode.NotFound, 'Không tìm thấy')
  await next()
}
