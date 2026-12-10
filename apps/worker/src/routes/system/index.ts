import { DbCheck, Health } from '@kimhuyhoang/shared'
import type { App } from '../../create-app'
import { APP_VERSION } from '../../lib/version'
import { requireDbCheck } from '../../middleware/require-db-check'
import { readDbCheck, recordDbCheck } from '../../services/system'
import { defineRoute } from '../define-route'

const healthRoute = defineRoute({
  method: 'get',
  path: '/health',
  auth: 'public',
  responses: {
    200: { content: { 'application/json': { schema: Health } }, description: 'API đang chạy' },
  },
})

const DB_CHECK_PATH = '/system/db-check'

const dbCheckResponses = {
  200: { content: { 'application/json': { schema: DbCheck } }, description: 'Trạng thái bản ghi thử' },
  404: { description: 'Endpoint thử D1 không bật ở môi trường này' },
}

const readDbCheckRoute = defineRoute({
  method: 'get',
  path: DB_CHECK_PATH,
  auth: 'public',
  responses: dbCheckResponses,
})

const recordDbCheckRoute = defineRoute({
  method: 'post',
  path: DB_CHECK_PATH,
  auth: 'public',
  responses: dbCheckResponses,
})

export function registerSystemRoutes(app: App): void {
  app.openapi(healthRoute, (c) => c.json({ version: APP_VERSION, time: Date.now() }, 200))

  // Đuôi `/*` khớp cả chính đường dẫn này.
  app.use(`${DB_CHECK_PATH}/*`, requireDbCheck)
  app.openapi(readDbCheckRoute, async (c) => c.json(await readDbCheck(c.var.deps), 200))
  app.openapi(recordDbCheckRoute, async (c) => c.json(await recordDbCheck(c.var.deps), 200))
}
