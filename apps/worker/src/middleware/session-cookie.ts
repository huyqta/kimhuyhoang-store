import type { Context } from 'hono'
import { deleteCookie, getCookie, setCookie } from 'hono/cookie'
import { SESSION_TTL_MS } from '../services/auth'

const NAME = 'sid'
/** Cách xác thực khai trong tài liệu OpenAPI. */
export const SESSION_SECURITY_SCHEME = {
  id: 'sessionCookie',
  definition: { type: 'apiKey', in: 'cookie', name: NAME },
} as const
const ATTRIBUTES = { path: '/', httpOnly: true, secure: true, sameSite: 'Lax' } as const

export const readSessionCookie = (c: Context) => getCookie(c, NAME)

export const writeSessionCookie = (c: Context, token: string) => {
  setCookie(c, NAME, token, { ...ATTRIBUTES, maxAge: SESSION_TTL_MS / 1000 })
}

export const clearSessionCookie = (c: Context) => {
  deleteCookie(c, NAME, ATTRIBUTES)
}
