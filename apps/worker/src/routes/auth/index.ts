import {
  ChangePasswordInput,
  CurrentUser,
  LoginInput,
  SelectStoreInput,
  StoreChoices,
} from '@kimhuyhoang/shared'
import type { App } from '../../create-app'
import { limitLoginRequests } from '../../middleware/login-rate-limit'
import { clearSessionCookie, writeSessionCookie } from '../../middleware/session-cookie'
import { changePassword, login, logout, toCurrentUser } from '../../services/auth'
import { listStoreChoices, selectStore } from '../../services/stores'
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
    429: { description: 'Gửi hoặc đăng nhập sai quá nhiều lần' },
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

const storeChoicesRoute = defineRoute({
  method: 'get',
  path: '/auth/stores',
  auth: 'user',
  responses: {
    200: { content: { 'application/json': { schema: StoreChoices } }, description: 'Cửa hàng được dùng' },
  },
})

const selectStoreRoute = defineRoute({
  method: 'post',
  path: '/auth/current-store',
  auth: 'user',
  request: { body: { content: { 'application/json': { schema: SelectStoreInput } } } },
  responses: { 204: { description: 'Đã chọn' }, 404: { description: 'Không tìm thấy' } },
})

const changePasswordRoute = defineRoute({
  method: 'post',
  path: '/auth/change-password',
  auth: 'user',
  request: { body: { content: { 'application/json': { schema: ChangePasswordInput } } } },
  responses: {
    204: { description: 'Đã đổi, mọi phiên bị đăng xuất' },
    409: { description: 'Mật khẩu hiện tại không đúng' },
    429: { description: 'Nhập sai mật khẩu quá nhiều lần' },
  },
})

export function registerAuthRoutes(app: App): void {
  // `/*` để khớp cả đường dẫn gốc mà vẫn là middleware, không phải một route trong registry.
  app.use('/auth/login/*', limitLoginRequests)
  app.openapi(changePasswordRoute, async (c) => {
    await changePassword(c.var.deps, c.var.actor, c.req.valid('json'))
    clearSessionCookie(c)
    return c.body(null, 204)
  })
  app.openapi(storeChoicesRoute, async (c) => c.json(await listStoreChoices(c.var.deps, c.var.actor), 200))
  app.openapi(selectStoreRoute, async (c) => {
    await selectStore(c.var.deps, c.var.actor, c.req.valid('json').storeId)
    return c.body(null, 204)
  })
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
