import { ProductImportInput, ProductImportResult } from '@kimhuyhoang/shared'
import type { App } from '../../create-app'
import { importProducts } from '../../services/products'
import { defineRoute } from '../define-route'

const importRoute = defineRoute({
  method: 'post',
  path: '/products/import',
  auth: 'admin',
  request: { body: { content: { 'application/json': { schema: ProductImportInput } } } },
  responses: {
    200: {
      content: { 'application/json': { schema: ProductImportResult } },
      description: 'Đã ghi các dòng hợp lệ',
    },
  },
})

export function registerProductImportRoutes(app: App): void {
  app.openapi(importRoute, async (c) =>
    c.json(await importProducts(c.var.deps, c.var.actor, c.req.valid('json')), 200),
  )
}
