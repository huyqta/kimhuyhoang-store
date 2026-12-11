import {
  LowStockList,
  newUuid,
  StockMovementReport,
  StockReport,
  StockReportWarehouses,
  StockValue,
  toVnDateString,
} from '@kimhuyhoang/shared'
import { describe, expect, it } from 'vitest'
import { createProduct } from '../factories/catalog'
import { adminInStore, call, cookieFor } from '../factories/http'
import { assignStores, createUser } from '../factories/users'

async function staffOf(storeId: string) {
  const user = await createUser()
  await assignStores(user.id, storeId)
  const cookie = await cookieFor(user.username)
  expect((await call('POST', '/auth/current-store', { cookie, body: { storeId } })).status).toBe(204)
  return cookie
}

async function importStock(cookie: string, warehouseId: string, productId: string) {
  const response = await call('POST', '/import-docs', {
    cookie,
    body: {
      id: newUuid(),
      warehouseId,
      reason: 'PURCHASE',
      supplierName: '',
      note: '',
      status: 'DONE',
      items: [{ productId, quantity: 3000, unitPrice: 1500 }],
    },
  })
  expect(response.status).toBe(201)
}

describe('API báo cáo tồn kho', () => {
  it('R1: giá trị tồn khớp với hàng vừa nhập', async () => {
    const { storeId, warehouseId, cookie } = await adminInStore()
    await importStock(cookie, warehouseId, await createProduct())

    const response = await call('GET', `/stock-report?storeId=${storeId}`, { cookie })

    expect(response.status).toBe(200)
    expect(StockReport.parse(await response.json()).items).toMatchObject([
      { warehouseId, quantity: 3000, costPrice: 1500, stockValue: 4500 },
    ])
    const total = await call('GET', `/stock-report/total-value?storeId=${storeId}`, { cookie })
    expect(StockValue.parse(await total.json())).toEqual({ totalValue: 4500 })
  })

  it('R12: response của nhân viên không chứa giá vốn hay giá trị tồn', async () => {
    const { storeId, warehouseId, cookie } = await adminInStore()
    await importStock(cookie, warehouseId, await createProduct({ minStock: 5000 }))
    const staff = await staffOf(storeId)

    const stock = await call('GET', '/stock-report', { cookie: staff })
    const low = await call('GET', '/stock-report/low-stock', { cookie: staff })
    const text = await stock.text()
    const lowText = await low.text()

    expect(StockReport.parse(JSON.parse(text)).items).toMatchObject([{ quantity: 3000 }])
    expect(LowStockList.parse(JSON.parse(lowText)).items).toMatchObject([{ quantity: 3000, minStock: 5000 }])
    expect(text + lowText).not.toMatch(/costPrice|stockValue/)
    expect((await call('GET', '/stock-report/total-value', { cookie: staff })).status).toBe(403)
  })

  it('R12: nhân viên không xem được cửa hàng khác', async () => {
    const mine = await adminInStore()
    const other = await adminInStore()
    await importStock(other.cookie, other.warehouseId, await createProduct())
    const staff = await staffOf(mine.storeId)

    const byStore = await call('GET', `/stock-report?storeId=${other.storeId}`, { cookie: staff })
    const byWarehouse = await call('GET', `/stock-report?warehouseId=${other.warehouseId}`, { cookie: staff })
    const warehouses = await call('GET', '/stock-report/warehouses', { cookie: staff })

    expect(StockReport.parse(await byStore.json()).items).toEqual([])
    expect(byWarehouse.status).toBe(404)
    expect(StockReportWarehouses.parse(await warehouses.json()).items.map((w) => w.id)).toEqual([
      mine.warehouseId,
    ])
  })

  it('R1: xuất – nhập – tồn đến hôm nay khớp với hàng vừa nhập', async () => {
    const { storeId, warehouseId, cookie } = await adminInStore()
    await importStock(cookie, warehouseId, await createProduct())
    const today = toVnDateString(Date.now())

    const response = await call(
      'GET',
      `/stock-report/movements?storeId=${storeId}&from=${today}&to=${today}`,
      {
        cookie,
      },
    )

    expect(response.status).toBe(200)
    expect(StockMovementReport.parse(await response.json()).items).toMatchObject([
      { openingQuantity: 0, inQuantity: 3000, outQuantity: 0, closingQuantity: 3000 },
    ])
  })

  it('R12: nhân viên gọi báo cáo xuất – nhập – tồn bị từ chối', async () => {
    const staff = await staffOf((await adminInStore()).storeId)

    const response = await call('GET', '/stock-report/movements?from=2026-03-01&to=2026-03-31', {
      cookie: staff,
    })

    expect(response.status).toBe(403)
  })

  it.each(['', 'from=2026-03-01', 'from=2026-03-02&to=2026-03-01', 'from=01/03/2026&to=2026-03-31'])(
    'kỳ báo cáo sai "%s" trả 400',
    async (params) => {
      const { cookie } = await adminInStore()

      expect((await call('GET', `/stock-report/movements?${params}`, { cookie })).status).toBe(400)
    },
  )

  it.each(['limit=201', 'warehouseId=', 'cursor=@@@'])('bộ lọc sai "%s" trả 400', async (param) => {
    const { cookie } = await adminInStore()

    expect((await call('GET', `/stock-report?${param}`, { cookie })).status).toBe(400)
  })
})
