import {
  CreateUserInput,
  IdParams,
  PageQuery,
  ResetPasswordInput,
  SessionList,
  SessionParams,
  UpdateUserInput,
  User,
  UserList,
} from '@kimhuyhoang/shared'
import type { App } from '../../create-app'
import { listUserSessions, revokeSession, revokeUserSessions } from '../../services/auth'
import {
  activateUser,
  createUser,
  deactivateUser,
  listUsers,
  resetPassword,
  updateUser,
} from '../../services/users'
import { defineRoute } from '../define-route'

const notFound = { 404: { description: 'Không tìm thấy' } }
const done = { 204: { description: 'Đã thực hiện' }, ...notFound }

const saved = { content: { 'application/json': { schema: User } }, description: 'Tài khoản đã lưu' }

const listRoute = defineRoute({
  method: 'get',
  path: '/users',
  auth: 'admin',
  request: { query: PageQuery },
  responses: { 200: { content: { 'application/json': { schema: UserList } }, description: 'Tài khoản' } },
})

const createRoute = defineRoute({
  method: 'post',
  path: '/users',
  auth: 'admin',
  request: { body: { content: { 'application/json': { schema: CreateUserInput } } } },
  responses: { 201: saved, ...notFound, 409: { description: 'Trùng tên đăng nhập' } },
})

const updateRoute = defineRoute({
  method: 'patch',
  path: '/users/{id}',
  auth: 'admin',
  request: { params: IdParams, body: { content: { 'application/json': { schema: UpdateUserInput } } } },
  responses: { 200: saved, ...notFound, 409: { description: 'Không thể tự đổi vai trò' } },
})

const activateRoute = defineRoute({
  method: 'post',
  path: '/users/{id}/activate',
  auth: 'admin',
  request: { params: IdParams },
  responses: done,
})

const resetPasswordRoute = defineRoute({
  method: 'post',
  path: '/users/{id}/reset-password',
  auth: 'admin',
  request: { params: IdParams, body: { content: { 'application/json': { schema: ResetPasswordInput } } } },
  responses: { ...done, 409: { description: 'Không thể tự đặt lại mật khẩu' } },
})

const listSessionsRoute = defineRoute({
  method: 'get',
  path: '/users/{id}/sessions',
  auth: 'admin',
  request: { params: IdParams, query: PageQuery },
  responses: {
    200: { content: { 'application/json': { schema: SessionList } }, description: 'Phiên còn hiệu lực' },
    ...notFound,
  },
})

const revokeSessionsRoute = defineRoute({
  method: 'post',
  path: '/users/{id}/sessions/revoke',
  auth: 'admin',
  request: { params: IdParams },
  responses: done,
})

const revokeSessionRoute = defineRoute({
  method: 'post',
  path: '/users/{id}/sessions/{sessionId}/revoke',
  auth: 'admin',
  request: { params: SessionParams },
  responses: done,
})

const deactivateRoute = defineRoute({
  method: 'post',
  path: '/users/{id}/deactivate',
  auth: 'admin',
  request: { params: IdParams },
  responses: { ...done, 409: { description: 'Không thể tự khoá tài khoản của mình' } },
})

function registerAccountRoutes(app: App): void {
  app.openapi(listRoute, async (c) => c.json(await listUsers(c.var.deps, c.req.valid('query')), 200))
  app.openapi(createRoute, async (c) =>
    c.json(await createUser(c.var.deps, c.var.actor, c.req.valid('json')), 201),
  )
  app.openapi(updateRoute, async (c) => {
    const { id } = c.req.valid('param')
    return c.json(await updateUser(c.var.deps, c.var.actor, id, c.req.valid('json')), 200)
  })
  app.openapi(activateRoute, async (c) => {
    await activateUser(c.var.deps, c.var.actor, c.req.valid('param').id)
    return c.body(null, 204)
  })
  app.openapi(resetPasswordRoute, async (c) => {
    await resetPassword(c.var.deps, c.var.actor, c.req.valid('param').id, c.req.valid('json'))
    return c.body(null, 204)
  })
}

export function registerUserRoutes(app: App): void {
  registerAccountRoutes(app)
  app.openapi(listSessionsRoute, async (c) =>
    c.json(await listUserSessions(c.var.deps, c.req.valid('param').id, c.req.valid('query')), 200),
  )
  app.openapi(revokeSessionsRoute, async (c) => {
    await revokeUserSessions(c.var.deps, c.var.actor, c.req.valid('param').id)
    return c.body(null, 204)
  })
  app.openapi(revokeSessionRoute, async (c) => {
    const { id, sessionId } = c.req.valid('param')
    await revokeSession(c.var.deps, c.var.actor, { userId: id, sessionId })
    return c.body(null, 204)
  })
  app.openapi(deactivateRoute, async (c) => {
    await deactivateUser(c.var.deps, c.var.actor, c.req.valid('param').id)
    return c.body(null, 204)
  })
}
