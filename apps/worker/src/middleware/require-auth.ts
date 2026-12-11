import { type ApiScope, DomainError, ErrorCode } from '@kimhuyhoang/shared'
import type { Context, MiddlewareHandler } from 'hono'
import type { AppEnv } from '../env'
import { resolveApiToken } from '../services/api-tokens'
import { resolveSession } from '../services/auth'
import type { Actor } from '../services/deps'
import { readBearerToken } from './bearer-token'
import { readSessionCookie, writeSessionCookie } from './session-cookie'

const unauthenticated = () => new DomainError(ErrorCode.Unauthenticated, 'Bạn cần đăng nhập')
const forbidden = () => new DomainError(ErrorCode.Forbidden, 'Bạn không có quyền thực hiện thao tác này')

/** R14: token chỉ gọi được route có khai scope, và phải có đủ các scope đó. */
async function tokenActor(c: Context<AppEnv>, token: string, scopes: ApiScope[]): Promise<Actor> {
  const resolved = await resolveApiToken(c.var.deps, token)
  if (!resolved) throw unauthenticated()
  if (scopes.length === 0 || !scopes.every((scope) => resolved.scopes.includes(scope))) throw forbidden()
  return resolved.actor
}

async function sessionActor(c: Context<AppEnv>, auth: 'user' | 'admin'): Promise<Actor> {
  const token = readSessionCookie(c)
  const session = token ? await resolveSession(c.var.deps, token) : null
  if (!token || !session) throw unauthenticated()
  // Cookie phải sống lâu bằng phiên vừa gia hạn, kể cả khi request bị từ chối vì vai trò.
  if (session.renewed) writeSessionCookie(c, token)
  if (auth === 'admin' && session.actor.role !== 'ADMIN') throw forbidden()
  return session.actor
}

export const requireAuth =
  (auth: 'user' | 'admin', scopes: ApiScope[]): MiddlewareHandler<AppEnv> =>
  async (c, next) => {
    // Đã gửi token thì chỉ xét token: token sai không được rơi về cookie.
    const token = readBearerToken(c)
    c.set('actor', token === undefined ? await sessionActor(c, auth) : await tokenActor(c, token, scopes))
    await next()
  }
