import { z } from '@hono/zod-openapi'
import { DbCheck, Health, SpikeSale, SpikeSaleInput } from '@kimhuyhoang/shared'
import openApiDocument from '../../../openapi.json'
import type { App } from '../../create-app'
import { APP_VERSION } from '../../lib/version'
import { requireDbCheck } from '../../middleware/require-db-check'
import { createSpikeSale, readDbCheck, recordDbCheck } from '../../services/system'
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

const SPIKE_SALE_PATH = '/system/spike-sale'

// Spike #4: dùng chung cờ với db-check nên production trả 404.
const spikeSaleRoute = defineRoute({
  method: 'post',
  path: SPIKE_SALE_PATH,
  auth: 'public',
  request: { body: { content: { 'application/json': { schema: SpikeSaleInput } } } },
  responses: {
    201: { content: { 'application/json': { schema: SpikeSale } }, description: 'Đã lưu' },
    404: { description: 'Endpoint thử D1 không bật ở môi trường này' },
    409: { description: 'Không đủ tồn kho' },
  },
})

export function registerSystemRoutes(app: App): void {
  app.openapi(healthRoute, (c) => c.json({ version: APP_VERSION, time: Date.now() }, 200))
  // Trả file đã commit (api:check giữ đồng bộ): sinh lại mỗi request sẽ vượt 10 ms CPU khi API lớn.
  app.openapi(openApiRoute, (c) => c.json(openApiDocument, 200))

  // Đuôi `/*` khớp cả chính đường dẫn này.
  app.use(`${DB_CHECK_PATH}/*`, requireDbCheck)
  app.openapi(readDbCheckRoute, async (c) => c.json(await readDbCheck({ db: c.var.db, now: Date.now }), 200))
  app.openapi(recordDbCheckRoute, async (c) =>
    c.json(await recordDbCheck({ db: c.var.db, now: Date.now }), 200),
  )

  app.use(`${SPIKE_SALE_PATH}/*`, requireDbCheck)
  app.openapi(spikeSaleRoute, async (c) =>
    c.json(await createSpikeSale({ db: c.var.db, now: Date.now }, c.req.valid('json')), 201),
  )
}
