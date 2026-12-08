import { z } from '@hono/zod-openapi'
import openApiDocument from '../../../openapi.json'
import type { App } from '../../create-app'
import { DOCS_HTML, DOCS_PATH } from '../../lib/docs-page'
import { defineRoute } from '../define-route'

const openApiRoute = defineRoute({
  method: 'get',
  path: '/openapi.json',
  auth: 'admin',
  responses: {
    200: {
      content: { 'application/json': { schema: z.record(z.string(), z.unknown()) } },
      description: 'Tài liệu OpenAPI',
    },
  },
})

const docsRoute = defineRoute({
  method: 'get',
  path: DOCS_PATH,
  auth: 'admin',
  responses: {
    200: { content: { 'text/html': { schema: z.string() } }, description: 'Trang tài liệu API' },
  },
})

export function registerDocsRoutes(app: App): void {
  // Trả file đã commit (api:check giữ đồng bộ): sinh lại mỗi request sẽ vượt 10 ms CPU khi API lớn.
  app.openapi(openApiRoute, (c) => c.json(openApiDocument, 200))
  // no-transform: Cloudflare không chèn script vào trang (CSP sẽ chặn và báo lỗi).
  app.openapi(docsRoute, (c) => c.html(DOCS_HTML, 200, { 'Cache-Control': 'no-transform' }))
}
