import { OpenAPIHono } from '@hono/zod-openapi'
import { ErrorCode, errorBody } from '@kimhuyhoang/shared'
import type { AppEnv } from './env'
import { handleError, validationHook } from './middleware/error-handler'

/** App rỗng với cấu hình chung; route được gắn ở app.ts (hoặc trong test). */
export function createApp() {
  const app = new OpenAPIHono<AppEnv>({ defaultHook: validationHook }).basePath('/api/v1')
  app.notFound((c) => c.json(errorBody(ErrorCode.NotFound, 'Không tìm thấy'), 404))
  app.onError(handleError)
  return app
}

export type App = ReturnType<typeof createApp>
