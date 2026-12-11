import { DomainError, ErrorCode } from '@kimhuyhoang/shared'
import type { MiddlewareHandler } from 'hono'
import type { AppEnv } from '../env'
import { constantTimeEqual } from '../lib/constant-time'
import { telegramBot } from '../lib/telegram'

const encoder = new TextEncoder()

/** R14: webhook chỉ nhận request mang đúng `secret_token` đã đăng ký với Telegram. */
export const requireTelegramSecret: MiddlewareHandler<AppEnv> = async (c, next) => {
  const bot = telegramBot(c.env)
  const given = c.req.header('x-telegram-bot-api-secret-token') ?? ''
  if (!bot || !constantTimeEqual(encoder.encode(given), encoder.encode(bot.webhookSecret))) {
    throw new DomainError(ErrorCode.Forbidden, 'Webhook không hợp lệ')
  }
  c.set('telegram', bot)
  await next()
}
