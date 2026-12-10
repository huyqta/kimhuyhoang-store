import { CustomerOpenDebt, DebtPayment, DebtPaymentReceipt, newUuid } from '@kimhuyhoang/shared'
import { describe, expect, it } from 'vitest'
import { runBatch } from '../../src/db/batch'
import { buildAdjustment } from '../../src/services/debt'
import { db } from '../factories/catalog'
import { createDebtor } from '../factories/customers'
import { adminInStore, call, cookieFor } from '../factories/http'
import { assignStores, createUser } from '../factories/users'

/** Nhân viên đang làm việc ở một cửa hàng, và một khách đang nợ 100.000đ. */
async function setup() {
  const { storeId } = await adminInStore()
  const staff = await createUser()
  await assignStores(staff.id, storeId)
  const cookie = await cookieFor(staff.username)
  await call('POST', '/auth/current-store', { cookie, body: { storeId } })
  const customerId = await createDebtor()
  const author = await createUser({ role: 'ADMIN' })
  await runBatch(
    db,
    buildAdjustment(db, {
      customerId,
      storeId,
      amount: 100_000,
      refId: newUuid(),
      createdBy: author.id,
      now: Date.now(),
      newId: newUuid,
    }),
  )
  const body = { id: newUuid(), customerId, amount: 40_000, method: 'CASH', note: '' }
  return { cookie, body, customerId }
}

describe('POST /debt-payments', () => {
  it('R13: lưu được 201, gửi lại được 200 với cùng phiếu', async () => {
    const { cookie, body } = await setup()

    const first = await call('POST', '/debt-payments', { cookie, body })
    const second = await call('POST', '/debt-payments', { cookie, body })

    expect([first.status, second.status]).toEqual([201, 200])
    const saved = DebtPayment.parse(await first.json())
    expect(await second.json()).toEqual(saved)
  })

  it('thu vượt dư nợ được 409', async () => {
    const { cookie, body } = await setup()

    const response = await call('POST', '/debt-payments', { cookie, body: { ...body, amount: 100_001 } })

    expect(response.status).toBe(409)
    expect(await response.json()).toMatchObject({ error: { code: 'DEBT_PAYMENT_EXCEEDED' } })
  })

  it.each([{ amount: 0 }, { amount: 1.5 }, { method: 'CARD' }, { invoiceIds: [] }, { id: 'abc' }])(
    'R9: dữ liệu sai (%o) được 400',
    async (wrong) => {
      const { cookie, body } = await setup()

      const response = await call('POST', '/debt-payments', { cookie, body: { ...body, ...wrong } })

      expect(response.status).toBe(400)
    },
  )
})

describe('GET /customers/{id}/open-invoices', () => {
  it('R11: trả dư nợ của khách', async () => {
    const { cookie, customerId } = await setup()

    const response = await call('GET', `/customers/${customerId}/open-invoices`, { cookie })

    expect(response.status).toBe(200)
    expect(CustomerOpenDebt.parse(await response.json())).toEqual({ debtBalance: 100_000, invoices: [] })
  })
})

describe('GET /debt-payments/{id}/receipt', () => {
  it('R12: người lập đọc được; nhân viên cửa hàng khác được 404', async () => {
    const { cookie, body } = await setup()
    await call('POST', '/debt-payments', { cookie, body })
    const other = await setup()

    const own = await call('GET', `/debt-payments/${body.id}/receipt`, { cookie })
    const foreign = await call('GET', `/debt-payments/${body.id}/receipt`, { cookie: other.cookie })

    expect([own.status, foreign.status]).toEqual([200, 404])
    expect(DebtPaymentReceipt.parse(await own.json())).toMatchObject({
      id: body.id,
      debt: { before: 100_000, after: 60_000 },
    })
  })
})
