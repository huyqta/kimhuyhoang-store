import { DebtLedger, DebtorList, newUuid } from '@kimhuyhoang/shared'
import { describe, expect, it } from 'vitest'
import { runBatch } from '../../src/db/batch'
import { buildAdjustment } from '../../src/services/debt'
import { db } from '../factories/catalog'
import { createDebtor } from '../factories/customers'
import { adminInStore, call, cookieFor } from '../factories/http'
import { assignStores, createUser } from '../factories/users'

/** Một nhân viên đã đăng nhập, và một khách đang nợ 100.000đ ghi ở cửa hàng nhân viên không thuộc. */
async function setup() {
  const { storeId: elsewhere } = await adminInStore()
  const { storeId } = await adminInStore()
  const staff = await createUser()
  await assignStores(staff.id, storeId)
  const cookie = await cookieFor(staff.username)
  const customerId = await createDebtor()
  await runBatch(
    db,
    buildAdjustment(db, {
      customerId,
      storeId: elsewhere,
      amount: 100_000,
      refId: newUuid(),
      createdBy: staff.id,
      now: Date.now(),
      newId: newUuid,
    }),
  )
  return { cookie, customerId }
}

describe('GET /customers/{id}/debt-ledger', () => {
  it('R11: nhân viên đọc được bút toán của mọi cửa hàng', async () => {
    const { cookie, customerId } = await setup()

    const response = await call('GET', `/customers/${customerId}/debt-ledger`, { cookie })

    expect(response.status).toBe(200)
    expect(DebtLedger.parse(await response.json())).toMatchObject({
      total: 1,
      page: 1,
      items: [{ kind: 'ADJUSTMENT', amount: 100_000, balanceAfter: 100_000 }],
    })
  })

  it('khách không tồn tại được 404', async () => {
    const { cookie } = await setup()

    const response = await call('GET', `/customers/${newUuid()}/debt-ledger`, { cookie })

    expect(response.status).toBe(404)
  })

  it.each(['page=0', 'pageSize=101'])('tham số sai (%s) được 400', async (query) => {
    const { cookie, customerId } = await setup()

    const response = await call('GET', `/customers/${customerId}/debt-ledger?${query}`, { cookie })

    expect(response.status).toBe(400)
  })
})

describe('GET /debtors', () => {
  it('R11: trả khách đang nợ kèm dư nợ', async () => {
    const { cookie, customerId } = await setup()

    const response = await call('GET', '/debtors?limit=200', { cookie })

    expect(response.status).toBe(200)
    const { items } = DebtorList.parse(await response.json())
    expect(items.find((row) => row.id === customerId)).toMatchObject({
      debtBalance: 100_000,
      openByStore: [],
    })
  })

  it('cursor bịa được 400', async () => {
    const { cookie } = await setup()

    const response = await call('GET', '/debtors?cursor=abc', { cookie })

    expect(response.status).toBe(400)
  })
})
