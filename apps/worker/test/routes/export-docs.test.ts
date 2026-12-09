import { ExportDoc, ExportDocList, newUuid } from '@kimhuyhoang/shared'
import { describe, expect, it } from 'vitest'
import { changeStock, createProduct, createStore, createWarehouse, quantityOf } from '../factories/catalog'
import { call, cookieFor } from '../factories/http'
import { assignStores, createUser } from '../factories/users'

async function adminInStore() {
  const storeId = await createStore({ code: `S${newUuid().slice(-8)}` })
  const warehouseId = await createWarehouse({ storeId })
  const cookie = await cookieFor((await createUser({ role: 'ADMIN' })).username)
  expect((await call('POST', '/auth/current-store', { cookie, body: { storeId } })).status).toBe(204)
  return { storeId, warehouseId, cookie }
}

const body = (warehouseId: string, productId: string, quantity = 2000) => ({
  id: newUuid(),
  warehouseId,
  reason: 'INTERNAL_USE',
  note: '',
  items: [{ productId, quantity }],
})

describe('API phiếu xuất', () => {
  it('F4: xuất hợp lệ 201 trừ tồn; gửi lại cùng id (R13) 200 và không trừ lần hai', async () => {
    const { warehouseId, cookie } = await adminInStore()
    const productId = await createProduct()
    await changeStock(productId, warehouseId, 5000).run()
    const payload = body(warehouseId, productId)

    const created = await call('POST', '/export-docs', { cookie, body: payload })
    const again = await call('POST', '/export-docs', { cookie, body: payload })

    expect(created.status).toBe(201)
    expect(ExportDoc.parse(await created.json())).toMatchObject({ status: 'DONE', reason: 'INTERNAL_USE' })
    expect(again.status).toBe(200)
    expect(await quantityOf(productId, warehouseId)).toBe(3000)
    const list = ExportDocList.parse(await (await call('GET', '/export-docs', { cookie })).json())
    expect(list.items).toMatchObject([{ id: payload.id, itemCount: 1 }])
    expect((await call('GET', `/export-docs/${payload.id}`, { cookie })).status).toBe(200)
  })

  it('R3: xuất vượt tồn 409 INSUFFICIENT_STOCK và tồn không đổi', async () => {
    const { warehouseId, cookie } = await adminInStore()
    const productId = await createProduct()
    await changeStock(productId, warehouseId, 1000).run()

    const response = await call('POST', '/export-docs', { cookie, body: body(warehouseId, productId, 1001) })

    expect(response.status).toBe(409)
    expect(await response.json()).toMatchObject({ error: { code: 'INSUFFICIENT_STOCK' } })
    expect(await quantityOf(productId, warehouseId)).toBe(1000)
  })

  it('dữ liệu sai 400: thiếu lý do, lý do lạ, không có dòng, trùng hàng, số lượng 0', async () => {
    const { warehouseId, cookie } = await adminInStore()
    const productId = await createProduct()
    const base = body(warehouseId, productId)
    const line = { productId, quantity: 1000 }
    const noReason = { id: base.id, warehouseId, note: '', items: base.items }

    for (const bad of [
      noReason,
      { ...base, reason: 'SALE' },
      { ...base, items: [] },
      { ...base, items: [line, line] },
      { ...base, items: [{ ...line, quantity: 0 }] },
    ]) {
      expect((await call('POST', '/export-docs', { cookie, body: bad })).status).toBe(400)
    }
  })

  it('R12: User không tạo, không xem được phiếu xuất (403)', async () => {
    const storeId = await createStore()
    const user = await createUser()
    await assignStores(user.id, storeId)
    const cookie = await cookieFor(user.username)

    const created = await call('POST', '/export-docs', {
      cookie,
      body: body(await createWarehouse({ storeId }), await createProduct()),
    })
    const listed = await call('GET', '/export-docs', { cookie })

    expect(created.status).toBe(403)
    expect(listed.status).toBe(403)
  })
})
