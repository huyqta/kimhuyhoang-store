import { OpenAPIHono } from '@hono/zod-openapi'
import { ErrorCode, errorBody } from '@kimhuyhoang/shared'
import type { AppEnv } from './env'
import { API_TOKEN_SECURITY_SCHEME } from './middleware/bearer-token'
import { handleError, validationHook } from './middleware/error-handler'
import { requireSameOrigin } from './middleware/require-same-origin'
import { securityHeaders } from './middleware/security-headers'
import { SESSION_SECURITY_SCHEME } from './middleware/session-cookie'

const BASE_PATH = '/api/v1'

/** App rỗng với cấu hình chung; route được gắn ở app.ts (hoặc trong test). */
export function createApp() {
  const root = new OpenAPIHono<AppEnv>({ defaultHook: validationHook })
  // Gắn trước basePath để phủ mọi `/api/*` vào Worker, không chỉ `/api/v1`.
  // File tĩnh không qua Worker; header của chúng nằm ở apps/web/public/_headers.
  root.use('*', securityHeaders(BASE_PATH))
  const app = root.basePath(BASE_PATH)
  app.notFound((c) => c.json(errorBody(ErrorCode.NotFound, 'Không tìm thấy'), 404))
  app.onError(handleError)
  app.use('*', requireSameOrigin)
  for (const { id, definition } of [SESSION_SECURITY_SCHEME, API_TOKEN_SECURITY_SCHEME]) {
    app.openAPIRegistry.registerComponent('securitySchemes', id, definition)
  }
  return app
}

export type App = ReturnType<typeof createApp>
