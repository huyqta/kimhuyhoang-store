import { createExecutionContext, createScheduledController, waitOnExecutionContext } from 'cloudflare:test'
import { env } from 'cloudflare:workers'
import { describe, expect, it } from 'vitest'
import worker from '../src/index'
import { sessionsOf, signIn, testDeps } from './factories/users'

describe('cron', () => {
  it('handler scheduled dọn phiên đã hết hạn', async () => {
    const { user } = await signIn(testDeps(0).deps)
    const context = createExecutionContext()

    await worker.scheduled(createScheduledController(), env, context)
    await waitOnExecutionContext(context)

    expect(await sessionsOf(user.id)).toEqual([])
  })
})
