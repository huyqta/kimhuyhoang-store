import { createExecutionContext, createScheduledController, waitOnExecutionContext } from 'cloudflare:test'
import { env } from 'cloudflare:workers'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Bindings } from '../src/env'
import worker from '../src/index'
import { botEnv, FAMILY_CHAT, fakeTelegram } from './factories/telegram'
import { sessionsOf, signIn, testDeps } from './factories/users'

// 21:00 giờ Việt Nam, giờ gửi báo cáo mặc định.
const NINE_PM = new Date(Date.UTC(2026, 11, 10, 14))

async function run(cron: string, bindings: Bindings = env, scheduledTime = NINE_PM) {
  const context = createExecutionContext()
  await worker.scheduled(createScheduledController({ cron, scheduledTime }), bindings, context)
  await waitOnExecutionContext(context)
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('cron', () => {
  it('lịch hằng đêm dọn phiên đã hết hạn', async () => {
    const { user } = await signIn(testDeps(0).deps)

    await run('0 18 * * *')

    expect(await sessionsOf(user.id)).toEqual([])
  })

  it('lịch mỗi giờ gửi báo cáo vào nhóm gia đình khi đúng giờ', async () => {
    const sent = fakeTelegram()

    await run('0 * * * *', botEnv)

    expect(sent).toHaveLength(1)
    expect(sent[0]?.chat_id).toBe(FAMILY_CHAT)
    expect(sent[0]?.text).toContain('Báo cáo ngày 10/12/2026')
  })

  it('môi trường chưa cấu hình bot thì lịch mỗi giờ không gửi gì', async () => {
    const sent = fakeTelegram()

    await run('0 * * * *')

    expect(sent).toEqual([])
  })
})
