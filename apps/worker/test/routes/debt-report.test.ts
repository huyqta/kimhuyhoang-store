import { DebtMovementReport, DebtReport, newUuid, toVnDateString } from '@kimhuyhoang/shared'
import { describe, expect, it } from 'vitest'
import { changeStock, createProduct } from '../factories/catalog'
import { createDebtor } from '../factories/customers'
import { adminInStore, call, cookieFor } from '../factories/http'
import { assignStores, createUser } from '../factories/users'

const today = () => toVnDateString(Date.now())

describe('API báo cáo công nợ', () => {
  it('R11: hoá đơn bán chịu vừa lập hiện ở nợ phải thu và nợ phát sinh', async () => {
    const { storeId, warehouseId, cookie } = await adminInStore({ isDefaultForStore: true })
    const productId = await createProduct()
    await changeStock(productId, warehouseId, 5000).run()
    const sold = await call('POST', '/invoices', {
      cookie,
      body: {
        id: newUuid(),
        customerId: await createDebtor(),
        items: [{ productId, quantity: 2000, unitPrice: 10_000, discount: 0 }],
        discount: 0,
        paidCash: 5000,
        paidTransfer: 0,
      },
    })
    expect(sold.status).toBe(201)

    const outstanding = await call('GET', `/debt-report?storeId=${storeId}`, { cookie })
    const movements = await call(
      'GET',
      `/debt-report/movements?storeId=${storeId}&from=${today()}&to=${today()}`,
      { cookie },
    )

    expect(outstanding.status).toBe(200)
    expect(DebtReport.parse(await outstanding.json())).toMatchObject({
      total: 15_000,
      byAge: { UP_TO_30: 15_000 },
      stores: [{ storeId, total: 15_000 }],
    })
    expect(movements.status).toBe(200)
    expect(DebtMovementReport.parse(await movements.json()).totals).toMatchObject({
      newDebt: 15_000,
      netChange: 15_000,
    })
  })

  it.each(['/debt-report', '/debt-report/movements?from=2026-03-01&to=2026-03-31'])(
    'R12: nhân viên gọi %s bị từ chối',
    async (path) => {
      const { storeId } = await adminInStore()
      const user = await createUser()
      await assignStores(user.id, storeId)
      const cookie = await cookieFor(user.username)

      expect((await call('GET', path, { cookie })).status).toBe(403)
    },
  )

  it.each([
    '',
    'from=2026-03-01',
    'from=2026-03-02&to=2026-03-01',
    // 367 ngày.
    'from=2026-01-01&to=2027-01-02',
  ])('kỳ sai "%s" trả 400', async (params) => {
    const { cookie } = await adminInStore()

    expect((await call('GET', `/debt-report/movements?${params}`, { cookie })).status).toBe(400)
  })
})
