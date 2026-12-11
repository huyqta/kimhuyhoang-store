import { createExecutionContext, waitOnExecutionContext } from 'cloudflare:test'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { app } from '../../src/app'
import { botEnv, FAMILY_CHAT, fakeTelegram, WEBHOOK_SECRET } from '../factories/telegram'

let updateId = 0
const help = (chatId = FAMILY_CHAT) => ({
  update_id: ++updateId,
  message: { message_id: 1, chat: { id: chatId, type: 'group' }, text: '/help' },
})

/** Gọi webhook như Telegram (không cookie, không Origin) và chờ phần chạy nền xong. */
async function deliver(body: unknown, { secret = WEBHOOK_SECRET, bindings = botEnv } = {}) {
  const context = createExecutionContext()
  const response = await app.request(
    '/api/v1/webhooks/telegram',
    {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-telegram-bot-api-secret-token': secret },
      body: JSON.stringify(body),
    },
    bindings,
    context,
  )
  await waitOnExecutionContext(context)
  return response
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('POST /webhooks/telegram', () => {
  it('đúng secret và đúng chat → 200 và bot gửi câu trả lời vào chat đó', async () => {
    const sent = fakeTelegram()

    const response = await deliver(help())

    expect(response.status).toBe(200)
    expect(sent).toHaveLength(1)
    expect(sent[0]?.url).toBe('https://api.telegram.org/bot123:token-gia/sendMessage')
    expect(sent[0]?.chat_id).toBe(FAMILY_CHAT)
    expect(sent[0]?.text).toContain('/doanhthu')
  })

  it.each(['', 'sai-secret', `${WEBHOOK_SECRET}x`])(
    'R14: secret "%s" → 403, không gửi gì',
    async (secret) => {
      const sent = fakeTelegram()

      const response = await deliver(help(), { secret })

      expect(response.status).toBe(403)
      expect(sent).toEqual([])
    },
  )

  it('R14: môi trường chưa cấu hình bot → 403', async () => {
    const bindings = { ...botEnv, TELEGRAM_WEBHOOK_SECRET: '' }

    expect((await deliver(help(), { secret: '', bindings })).status).toBe(403)
  })

  it('R14: chat lạ vẫn nhận 200 (để Telegram không gửi lại) nhưng bot im lặng', async () => {
    const sent = fakeTelegram()

    expect((await deliver(help(999))).status).toBe(200)
    expect(sent).toEqual([])
  })

  it('tin dài tối đa của Telegram toàn emoji vẫn được nhận', async () => {
    const update = { update_id: ++updateId, message: { chat: { id: 999 }, text: '😀'.repeat(4096) } }

    expect((await deliver(update)).status).toBe(200)
  })

  it('body không phải update → 400', async () => {
    const response = await deliver({ message: 'x' })

    expect(response.status).toBe(400)
    expect(await response.json()).toMatchObject({ error: { code: 'VALIDATION_ERROR' } })
  })

  it('Telegram API lỗi thì chỉ ghi log, không đưa token vào log', async () => {
    fakeTelegram(500)
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined)

    expect((await deliver(help())).status).toBe(200)
    expect(log).toHaveBeenCalledWith(expect.objectContaining({ event: 'telegram.reply_failed' }))
    expect(JSON.stringify(log.mock.calls)).not.toContain('token-gia')
  })
})
