import { newUuid, SalesReport, TopProducts, toVnDateString } from '@kimhuyhoang/shared'
import { describe, expect, it } from 'vitest'
import { changeStock, createProduct } from '../factories/catalog'
import { adminInStore, call, cookieFor } from '../factories/http'
import { assignStores, createUser } from '../factories/users'

const today = () => toVnDateString(Date.now())

describe('API báo cáo bán hàng', () => {
  it('R6: hoá đơn vừa bán hiện doanh thu, giá vốn, lãi gộp và hàng bán chạy', async () => {
    const { storeId, warehouseId, cookie } = await adminInStore({ isDefaultForStore: true })
    const productId = await createProduct({ costPrice: 3000 })
    await changeStock(productId, warehouseId, 5000).run()
    const sold = await call('POST', '/invoices', {
      cookie,
      body: {
        id: newUuid(),
        customerId: null,
        items: [{ productId, quantity: 2000, unitPrice: 10_000, discount: 0 }],
        discount: 0,
        paidCash: 20_000,
        paidTransfer: 0,
      },
    })
    expect(sold.status).toBe(201)
    const query = `storeId=${storeId}&from=${today()}&to=${today()}`

    const report = await call('GET', `/sales-report?${query}&groupBy=store`, { cookie })
    const top = await call('GET', `/sales-report/top-products?${query}`, { cookie })

    expect(report.status).toBe(200)
    expect(SalesReport.parse(await report.json())).toMatchObject({
      items: [{ key: storeId, revenue: 20_000, cost: 6000, grossProfit: 14_000 }],
      totals: { invoiceCount: 1, revenue: 20_000, grossProfit: 14_000 },
    })
    expect(top.status).toBe(200)
    expect(TopProducts.parse(await top.json()).items).toMatchObject([
      { id: productId, quantity: 2000, amount: 20_000 },
    ])
  })

  it.each(['/sales-report', '/sales-report/top-products'])(
    'R12: nhân viên gọi %s bị từ chối',
    async (path) => {
      const { storeId } = await adminInStore()
      const user = await createUser()
      await assignStores(user.id, storeId)
      const cookie = await cookieFor(user.username)

      const response = await call('GET', `${path}?from=2026-03-01&to=2026-03-31`, { cookie })

      expect(response.status).toBe(403)
    },
  )

  it.each([
    '',
    'from=2026-03-01',
    'from=2026-03-02&to=2026-03-01',
    'from=01/03/2026&to=2026-03-31',
    // 367 ngày.
    'from=2026-01-01&to=2027-01-02',
    'from=2026-03-01&to=2026-03-31&groupBy=week',
  ])('bộ lọc sai "%s" trả 400', async (params) => {
    const { cookie } = await adminInStore()

    expect((await call('GET', `/sales-report?${params}`, { cookie })).status).toBe(400)
  })

  it('kỳ đúng 366 ngày được chấp nhận', async () => {
    const { cookie } = await adminInStore()

    const response = await call('GET', '/sales-report?from=2026-01-01&to=2027-01-01', { cookie })

    expect(response.status).toBe(200)
  })
})
