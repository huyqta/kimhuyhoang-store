import { ImportDoc, ImportDocList, newUuid } from '@kimhuyhoang/shared'
import { describe, expect, it } from 'vitest'
import { createProduct, createStore, createWarehouse, quantityOf } from '../factories/catalog'
import { call, cookieFor } from '../factories/http'
import { assignStores, createUser } from '../factories/users'

async function adminInStore() {
  const storeId = await createStore({ code: `S${newUuid().slice(-8)}` })
  const warehouseId = await createWarehouse({ storeId })
  const cookie = await cookieFor((await createUser({ role: 'ADMIN' })).username)
  expect((await call('POST', '/auth/current-store', { cookie, body: { storeId } })).status).toBe(204)
  return { storeId, warehouseId, cookie }
}

const body = (warehouseId: string, productId: string, status: 'DRAFT' | 'DONE' = 'DONE') => ({
  id: newUuid(),
  warehouseId,
  reason: 'PURCHASE',
  supplierName: 'NCC',
  note: '',
  status,
  items: [{ productId, quantity: 5000, unitPrice: 1200 }],
})

describe('API phiếu nhập', () => {
  it('F3: tạo phiếu hoàn thành 201, cộng tồn; gửi lại cùng id (R13) 200 và không cộng lần hai', async () => {
    const { warehouseId, cookie } = await adminInStore()
    const productId = await createProduct()
    const payload = body(warehouseId, productId)

    const created = await call('POST', '/import-docs', { cookie, body: payload })
    const again = await call('POST', '/import-docs', { cookie, body: payload })

    expect(created.status).toBe(201)
    expect(ImportDoc.parse(await created.json())).toMatchObject({ status: 'DONE', reason: 'PURCHASE' })
    expect(again.status).toBe(200)
    expect(await quantityOf(productId, warehouseId)).toBe(5000)
  })

  it('nháp: sửa rồi hoàn thành; sau đó sửa lại 409 DOCUMENT_COMPLETED (R5)', async () => {
    const { warehouseId, cookie } = await adminInStore()
    const productId = await createProduct()
    const draft = body(warehouseId, productId, 'DRAFT')
    await call('POST', '/import-docs', { cookie, body: draft })

    const done = await call('PUT', `/import-docs/${draft.id}`, { cookie, body: { ...draft, status: 'DONE' } })
    const locked = await call('PUT', `/import-docs/${draft.id}`, { cookie, body: draft })

    expect(done.status).toBe(200)
    expect(locked.status).toBe(409)
    expect(await locked.json()).toMatchObject({ error: { code: 'DOCUMENT_COMPLETED' } })
    const list = ImportDocList.parse(await (await call('GET', '/import-docs', { cookie })).json())
    expect(list.items).toMatchObject([{ id: draft.id, status: 'DONE', itemCount: 1 }])
    expect((await call('GET', `/import-docs/${draft.id}`, { cookie })).status).toBe(200)
  })

  it('dữ liệu sai 400: không có dòng hàng, trùng hàng, số lượng 0', async () => {
    const { warehouseId, cookie } = await adminInStore()
    const productId = await createProduct()
    const base = body(warehouseId, productId)
    const line = { productId, quantity: 1000, unitPrice: 1 }

    for (const items of [[], [line, line], [{ ...line, quantity: 0 }]]) {
      const response = await call('POST', '/import-docs', { cookie, body: { ...base, items } })
      expect(response.status).toBe(400)
    }
  })

  it('R12: User không tạo được phiếu nhập (403)', async () => {
    const storeId = await createStore()
    const user = await createUser()
    await assignStores(user.id, storeId)

    const response = await call('POST', '/import-docs', {
      cookie: await cookieFor(user.username),
      body: body(await createWarehouse({ storeId }), await createProduct()),
    })

    expect(response.status).toBe(403)
  })
})
