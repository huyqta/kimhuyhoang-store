import { DebtAdjustment, newUuid } from '@kimhuyhoang/shared'
import { describe, expect, it } from 'vitest'
import { createDebtor } from '../factories/customers'
import { adminInStore, call } from '../factories/http'

/** Admin đang làm việc ở một cửa hàng, và một khách chưa nợ gì. */
async function setup() {
  const { cookie } = await adminInStore()
  const customerId = await createDebtor()
  const body = { id: newUuid(), customerId, direction: 'INCREASE', amount: 40_000, reason: 'Nợ sổ cũ' }
  return { cookie, body }
}

describe('POST /debt-adjustments', () => {
  it('R13: lưu được 201, gửi lại được 200 với cùng phiếu', async () => {
    const { cookie, body } = await setup()

    const first = await call('POST', '/debt-adjustments', { cookie, body })
    const second = await call('POST', '/debt-adjustments', { cookie, body })

    expect([first.status, second.status]).toEqual([201, 200])
    const saved = DebtAdjustment.parse(await first.json())
    expect(saved.amount).toBe(40_000)
    expect(await second.json()).toEqual(saved)
  })

  it('giảm vượt dư nợ được 409', async () => {
    const { cookie, body } = await setup()

    const response = await call('POST', '/debt-adjustments', {
      cookie,
      body: { ...body, direction: 'DECREASE' },
    })

    expect(response.status).toBe(409)
    expect(await response.json()).toMatchObject({ error: { code: 'DEBT_ADJUSTMENT_EXCEEDED' } })
  })

  it.each([{ amount: 0 }, { amount: -1 }, { amount: 1.5 }, { reason: '   ' }, { direction: 'SET' }])(
    'R9: dữ liệu sai hoặc thiếu lý do (%o) được 400',
    async (wrong) => {
      const { cookie, body } = await setup()

      const response = await call('POST', '/debt-adjustments', { cookie, body: { ...body, ...wrong } })

      expect(response.status).toBe(400)
    },
  )
})
