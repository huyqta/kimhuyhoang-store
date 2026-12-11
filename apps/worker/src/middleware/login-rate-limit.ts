import { DomainError, ErrorCode } from '@kimhuyhoang/shared'
import type { MiddlewareHandler } from 'hono'
import type { AppEnv } from '../env'
import { rateLimitKey } from '../lib/ip'

/**
 * Chặn gửi dồn trước khi tới D1 (ADR 0009): mỗi lần thử đăng nhập đều ghi một dòng, gói Free
 * chỉ cho 100.000 dòng mỗi ngày. Giới hạn đoán mật khẩu theo tài khoản vẫn nằm ở service.
 */
export const limitLoginRequests: MiddlewareHandler<AppEnv> = async (c, next) => {
  // Chỉ POST ghi D1. Đếm cả GET thì một trang lạ nhúng vài thẻ ảnh là khoá được đăng nhập của cả IP.
  if (c.req.method !== 'POST') return next()

  const key = rateLimitKey(c.req.header('cf-connecting-ip') ?? 'unknown')
  const { success } = await c.env.LOGIN_RATE_LIMITER.limit({ key })
  if (!success) {
    throw new DomainError(ErrorCode.RateLimited, 'Đăng nhập quá nhiều lần, hãy thử lại sau một phút')
  }
  await next()
}
