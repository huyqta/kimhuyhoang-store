import { z } from '@hono/zod-openapi'
import { Health } from '@kimhuyhoang/shared'
import openApiDocument from '../../../openapi.json'
import type { App } from '../../create-app'
import { APP_VERSION } from '../../lib/version'
import { defineRoute } from '../define-route'

const healthRoute = defineRoute({
  method: 'get',
  path: '/health',
  auth: 'public',
  responses: {
    200: { content: { 'application/json': { schema: Health } }, description: 'API đang chạy' },
  },
})

const openApiRoute = defineRoute({
  method: 'get',
  path: '/openapi.json',
  auth: 'public',
  responses: {
    200: {
      content: { 'application/json': { schema: z.record(z.string(), z.unknown()) } },
      description: 'Tài liệu OpenAPI',
    },
  },
})

export function registerSystemRoutes(app: App): void {
  app.openapi(healthRoute, (c) => c.json({ version: APP_VERSION, time: Date.now() }, 200))
  // Trả file đã commit (api:check giữ đồng bộ): sinh lại mỗi request sẽ vượt 10 ms CPU khi API lớn.
  app.openapi(openApiRoute, (c) => c.json(openApiDocument, 200))
}
