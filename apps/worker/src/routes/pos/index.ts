import { PosCatalog, PosCatalogQuery } from '@kimhuyhoang/shared'
import type { App } from '../../create-app'
import { getPosCatalog } from '../../services/sales'
import { defineRoute } from '../define-route'

// Ngoại lệ duy nhất được trả cả danh mục (docs/conventions/api.md); cửa hàng lấy từ phiên (R12).
const catalogRoute = defineRoute({
  method: 'get',
  path: '/pos/catalog',
  auth: 'user',
  request: { query: PosCatalogQuery },
  responses: {
    200: { content: { 'application/json': { schema: PosCatalog } }, description: 'Danh mục bán hàng' },
    409: { description: 'Cửa hàng chưa có kho bán hàng' },
  },
})

export function registerPosRoutes(app: App): void {
  app.openapi(catalogRoute, async (c) =>
    c.json(await getPosCatalog(c.var.deps, c.var.actor, c.req.valid('query')), 200),
  )
}
