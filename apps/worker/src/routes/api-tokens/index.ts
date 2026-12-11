import { ApiTokenList, CreateApiTokenInput, CreatedApiToken, IdParams, PageQuery } from '@kimhuyhoang/shared'
import type { App } from '../../create-app'
import { createApiToken, listApiTokens, revokeApiToken } from '../../services/api-tokens'
import { defineRoute } from '../define-route'

const listRoute = defineRoute({
  method: 'get',
  path: '/api-tokens',
  auth: 'admin',
  request: { query: PageQuery },
  responses: {
    200: { content: { 'application/json': { schema: ApiTokenList } }, description: 'API token' },
  },
})

// R14: response này là lần duy nhất token gốc xuất hiện.
const createRoute = defineRoute({
  method: 'post',
  path: '/api-tokens',
  auth: 'admin',
  request: { body: { content: { 'application/json': { schema: CreateApiTokenInput } } } },
  responses: {
    201: { content: { 'application/json': { schema: CreatedApiToken } }, description: 'Token mới' },
    404: { description: 'Không tìm thấy cửa hàng' },
  },
})

const revokeRoute = defineRoute({
  method: 'post',
  path: '/api-tokens/{id}/revoke',
  auth: 'admin',
  request: { params: IdParams },
  responses: { 204: { description: 'Đã thu hồi' }, 404: { description: 'Không tìm thấy token' } },
})

export function registerApiTokenRoutes(app: App): void {
  app.openapi(listRoute, async (c) =>
    c.json(await listApiTokens(c.var.deps, c.var.actor, c.req.valid('query')), 200),
  )
  app.openapi(createRoute, async (c) =>
    c.json(await createApiToken(c.var.deps, c.var.actor, c.req.valid('json')), 201),
  )
  app.openapi(revokeRoute, async (c) => {
    await revokeApiToken(c.var.deps, c.var.actor, c.req.valid('param').id)
    return c.body(null, 204)
  })
}
