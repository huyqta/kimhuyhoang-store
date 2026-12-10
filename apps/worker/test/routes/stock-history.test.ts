import { newUuid, StockCard, StockDocList } from '@kimhuyhoang/shared'
import { describe, expect, it } from 'vitest'
import { createProduct, createStore, createWarehouse } from '../factories/catalog'
import { call, cookieFor } from '../factories/http'
import { createUser } from '../factories/users'

async function admin() {
  const storeId = await createStore({ code: `S${newUuid().slice(-8)}` })
  const warehouseId = await createWarehouse({ storeId })
  const cookie = await cookieFor((await createUser({ role: 'ADMIN' })).username)
  expect((await call('POST', '/auth/current-store', { cookie, body: { storeId } })).status).toBe(204)
  return { warehouseId, cookie }
}

async function importStock(cookie: string, warehouseId: string, productId: string, quantity: number) {
  const response = await call('POST', '/import-docs', {
    cookie,
    body: {
      id: newUuid(),
      warehouseId,
      reason: 'PURCHASE',
      supplierName: '',
      note: '',
      status: 'DONE',
      items: [{ productId, quantity, unitPrice: 100 }],
    },
  })
  expect(response.status).toBe(201)
}

describe('API lịch sử phiếu kho', () => {
  it('F6: danh sách phiếu lọc theo loại; bộ lọc sai trả 400', async () => {
    const { warehouseId, cookie } = await admin()
    await importStock(cookie, warehouseId, await createProduct(), 3000)

    const all = await call('GET', '/inventory-docs', { cookie })
    const exports = await call('GET', '/inventory-docs?type=EXPORT', { cookie })
    const backwards = await call('GET', '/inventory-docs?from=2027-02-02&to=2027-02-01', { cookie })
    const badType = await call('GET', '/inventory-docs?type=SALE', { cookie })

    expect(all.status).toBe(200)
    expect(StockDocList.parse(await all.json()).items).toHaveLength(1)
    expect(StockDocList.parse(await exports.json()).items).toEqual([])
    expect(backwards.status).toBe(400)
    expect(badType.status).toBe(400)
  })

  it('ADR 0008: trả tổng số; tham số phân trang ngoài giới hạn trả 400', async () => {
    const { warehouseId, cookie } = await admin()
    await importStock(cookie, warehouseId, await createProduct(), 3000)

    const second = await call('GET', '/inventory-docs?page=2&pageSize=20', { cookie })
    const rejected = await Promise.all(
      ['pageSize=101', 'page=0', 'sort=costPrice', 'order=up'].map((param) =>
        call('GET', `/inventory-docs?${param}`, { cookie }),
      ),
    )

    expect(StockDocList.parse(await second.json())).toEqual({ items: [], total: 1, page: 2, pageSize: 20 })
    expect(rejected.map((response) => response.status)).toEqual([400, 400, 400, 400])
  })

  it.each(['import-docs', 'export-docs', 'transfer-docs'])(
    'ADR 0008: /%s chặn pageSize quá 100',
    async (path) => {
      const { cookie } = await admin()

      expect((await call('GET', `/${path}?pageSize=101`, { cookie })).status).toBe(400)
      expect((await call('GET', `/${path}?pageSize=100`, { cookie })).status).toBe(200)
    },
  )

  it('R12: phiếu của cửa hàng khác không xuất hiện', async () => {
    const mine = await admin()
    const other = await admin()
    await importStock(other.cookie, other.warehouseId, await createProduct(), 3000)

    // Cửa hàng chỉ lấy từ phiên: `storeId` gửi kèm bị bỏ qua.
    const response = await call('GET', '/inventory-docs?storeId=other', { cookie: mine.cookie })

    expect(StockDocList.parse(await response.json())).toMatchObject({ items: [], total: 0 })
  })
})

describe('API thẻ kho', () => {
  it('F6, R1: thẻ kho khớp tồn hiện tại', async () => {
    const { warehouseId, cookie } = await admin()
    const productId = await createProduct()
    await importStock(cookie, warehouseId, productId, 3000)
    await importStock(cookie, warehouseId, productId, 2000)

    const response = await call('GET', `/stock-card?productId=${productId}&warehouseId=${warehouseId}`, {
      cookie,
    })

    expect(response.status).toBe(200)
    const card = StockCard.parse(await response.json())
    expect(card.items.map((line) => line.quantityAfter)).toEqual([5000, 3000])
    expect(card.currentQuantity).toBe(card.items[0]?.quantityAfter)
  })

  it('R12: kho của cửa hàng khác 404; thiếu hàng hoặc kho 400', async () => {
    const mine = await admin()
    const other = await admin()
    const productId = await createProduct()

    const foreign = await call('GET', `/stock-card?productId=${productId}&warehouseId=${other.warehouseId}`, {
      cookie: mine.cookie,
    })
    const missing = await call('GET', '/stock-card', { cookie: mine.cookie })

    expect(foreign.status).toBe(404)
    expect(missing.status).toBe(400)
  })
})
