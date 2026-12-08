import { OpenAPIHono } from '@hono/zod-openapi'
import { ErrorCode, errorBody } from '@kimhuyhoang/shared'
import { secureHeaders } from 'hono/secure-headers'
import type { AppEnv } from './env'
import { handleError, validationHook } from './middleware/error-handler'
import { requireSameOrigin } from './middleware/require-same-origin'

/** App rỗng với cấu hình chung; route được gắn ở app.ts (hoặc trong test). */
export function createApp() {
  const root = new OpenAPIHono<AppEnv>({ defaultHook: validationHook })
  // Gắn trước basePath để phủ mọi `/api/*` vào Worker, không chỉ `/api/v1`.
  // File tĩnh không qua Worker; header của chúng nằm ở apps/web/public/_headers.
  root.use(
    '*',
    secureHeaders({
      contentSecurityPolicy: { defaultSrc: ["'none'"], frameAncestors: ["'none'"] },
      referrerPolicy: 'strict-origin-when-cross-origin',
      strictTransportSecurity: 'max-age=31536000',
      xFrameOptions: 'DENY',
    }),
  )
  const app = root.basePath('/api/v1')
  app.notFound((c) => c.json(errorBody(ErrorCode.NotFound, 'Không tìm thấy'), 404))
  app.onError(handleError)
  app.use('*', requireSameOrigin)
  return app
}

export type App = ReturnType<typeof createApp>
