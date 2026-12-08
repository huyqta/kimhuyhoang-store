import { CurrentUser, LoginInput } from '@kimhuyhoang/shared'
import type { App } from '../../create-app'
import { clearSessionCookie, writeSessionCookie } from '../../middleware/session-cookie'
import { login, logout, toCurrentUser } from '../../services/auth'
import { defineRoute } from '../define-route'

const currentUser = { content: { 'application/json': { schema: CurrentUser } }, description: 'Người dùng' }

const loginRoute = defineRoute({
  method: 'post',
  path: '/auth/login',
  auth: 'public',
  request: { body: { content: { 'application/json': { schema: LoginInput } } } },
  responses: {
    200: currentUser,
    401: { description: 'Sai tên đăng nhập hoặc mật khẩu' },
    429: { description: 'Đăng nhập sai quá nhiều lần' },
  },
})

const logoutRoute = defineRoute({
  method: 'post',
  path: '/auth/logout',
  auth: 'user',
  responses: { 204: { description: 'Đã đăng xuất' } },
})

const meRoute = defineRoute({
  method: 'get',
  path: '/auth/me',
  auth: 'user',
  responses: { 200: currentUser },
})

export function registerAuthRoutes(app: App): void {
  app.openapi(loginRoute, async (c) => {
    const { token, user } = await login(c.var.deps, c.req.valid('json'), {
      ip: c.req.header('cf-connecting-ip') ?? 'unknown',
      userAgent: c.req.header('user-agent'),
    })
    writeSessionCookie(c, token)
    return c.json(user, 200)
  })
  app.openapi(logoutRoute, async (c) => {
    await logout(c.var.deps, c.var.actor)
    clearSessionCookie(c)
    return c.body(null, 204)
  })
  app.openapi(meRoute, (c) => c.json(toCurrentUser(c.var.actor), 200))
}
