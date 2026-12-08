import { DomainError, ErrorCode } from '@kimhuyhoang/shared'
import type { MiddlewareHandler } from 'hono'
import type { AppEnv } from '../env'
import { resolveSession } from '../services/auth'
import { readSessionCookie, writeSessionCookie } from './session-cookie'

export const requireAuth =
  (auth: 'user' | 'admin'): MiddlewareHandler<AppEnv> =>
  async (c, next) => {
    const token = readSessionCookie(c)
    const session = token ? await resolveSession(c.var.deps, token) : null
    if (!token || !session) throw new DomainError(ErrorCode.Unauthenticated, 'Bạn cần đăng nhập')
    // Cookie phải sống lâu bằng phiên vừa gia hạn, kể cả khi request bị từ chối vì vai trò.
    if (session.renewed) writeSessionCookie(c, token)
    if (auth === 'admin' && session.actor.role !== 'ADMIN') {
      throw new DomainError(ErrorCode.Forbidden, 'Bạn không có quyền thực hiện thao tác này')
    }
    c.set('actor', session.actor)
    await next()
  }
