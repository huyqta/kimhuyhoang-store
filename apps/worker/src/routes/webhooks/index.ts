import { TelegramUpdate } from '@kimhuyhoang/shared'
import type { App } from '../../create-app'
import { logError } from '../../lib/logger'
import { requireTelegramSecret } from '../../middleware/telegram-secret'
import { answerTelegramUpdate } from '../../services/telegram'
import { defineRoute } from '../define-route'

// `public`: không dùng phiên hay API token; secret của webhook được kiểm tra trước khi đọc body.
const telegramRoute = defineRoute({
  method: 'post',
  path: '/webhooks/telegram',
  auth: 'public',
  request: { body: { content: { 'application/json': { schema: TelegramUpdate } } } },
  responses: {
    200: { description: 'Đã nhận; trả lời được gửi sau' },
    403: { description: 'Sai secret của webhook' },
  },
})

export function registerWebhookRoutes(app: App): void {
  // `/*` để khớp cả đường dẫn gốc mà vẫn là middleware, không phải một route trong registry.
  app.use('/webhooks/telegram/*', requireTelegramSecret)
  app.openapi(telegramRoute, (c) => {
    // Trả 200 ngay: Telegram gửi lại update nếu chờ lâu.
    const answer = answerTelegramUpdate(c.var.deps, c.var.telegram, c.req.valid('json'))
    c.executionCtx.waitUntil(
      answer.catch((error: unknown) => {
        logError({ event: 'telegram.reply_failed', error: String(error) })
      }),
    )
    return c.body(null, 200)
  })
}
