import { env } from 'cloudflare:workers'
import { vi } from 'vitest'
import type { Bindings } from '../../src/env'

export const WEBHOOK_SECRET = 'secret-cua-webhook'
export const FAMILY_CHAT = -100_123

/** Môi trường đã cấu hình bot, với giá trị giả. */
export const botEnv: Bindings = {
  ...env,
  TELEGRAM_BOT_TOKEN: '123:token-gia',
  TELEGRAM_WEBHOOK_SECRET: WEBHOOK_SECRET,
  TELEGRAM_CHAT_IDS: `${String(FAMILY_CHAT)}, 42`,
  TELEGRAM_REPORT_CHAT_ID: String(FAMILY_CHAT),
}

/** Thay Telegram API (thứ bên ngoài duy nhất được mock); trả các tin đã gửi. */
export function fakeTelegram(status = 200) {
  const sent: { url: string; chat_id: number; text: string }[] = []
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
    const request = new Request(input, init)
    sent.push({ url: request.url, ...(await request.json<{ chat_id: number; text: string }>()) })
    return new Response(null, { status })
  })
  return sent
}
