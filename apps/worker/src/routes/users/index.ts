import { SessionList, SessionParams, UserParams } from '@kimhuyhoang/shared'
import type { App } from '../../create-app'
import { listUserSessions, revokeSession, revokeUserSessions } from '../../services/auth'
import { deactivateUser } from '../../services/users'
import { defineRoute } from '../define-route'

// 401 / 403 là chung cho mọi route cần quyền nên không lặp lại ở từng route.
const notFound = { 404: { description: 'Không tìm thấy' } }
const done = { 204: { description: 'Đã thực hiện' }, ...notFound }

const listSessionsRoute = defineRoute({
  method: 'get',
  path: '/users/{id}/sessions',
  auth: 'admin',
  request: { params: UserParams },
  responses: {
    200: { content: { 'application/json': { schema: SessionList } }, description: 'Phiên còn hiệu lực' },
    ...notFound,
  },
})

const revokeSessionsRoute = defineRoute({
  method: 'post',
  path: '/users/{id}/sessions/revoke',
  auth: 'admin',
  request: { params: UserParams },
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
  request: { params: UserParams },
  responses: { ...done, 409: { description: 'Không thể tự khoá tài khoản của mình' } },
})

export function registerUserRoutes(app: App): void {
  app.openapi(listSessionsRoute, async (c) =>
    c.json(await listUserSessions(c.var.deps, c.req.valid('param').id), 200),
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
