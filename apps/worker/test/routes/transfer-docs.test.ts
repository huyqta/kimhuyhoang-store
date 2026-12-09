import { newUuid, TransferDoc, TransferDocList } from '@kimhuyhoang/shared'
import { describe, expect, it } from 'vitest'
import { changeStock, createProduct, createStore, createWarehouse, quantityOf } from '../factories/catalog'
import { call, cookieFor } from '../factories/http'
import { assignStores, createUser } from '../factories/users'

async function adminInStore() {
  const storeId = await createStore({ code: `S${newUuid().slice(-8)}` })
  const fromId = await createWarehouse({ storeId })
  const toId = await createWarehouse({ storeId })
  const cookie = await cookieFor((await createUser({ role: 'ADMIN' })).username)
  expect((await call('POST', '/auth/current-store', { cookie, body: { storeId } })).status).toBe(204)
  return { storeId, fromId, toId, cookie }
}

const body = (fromId: string, toId: string, productId: string, quantity = 2000) => ({
  id: newUuid(),
  warehouseId: fromId,
  toWarehouseId: toId,
  note: '',
  items: [{ productId, quantity }],
})

describe('API phiếu chuyển kho', () => {
  it('R7: chuyển hợp lệ 201; gửi lại cùng id (R13) 200 và không chuyển lần hai', async () => {
    const { fromId, toId, cookie } = await adminInStore()
    const productId = await createProduct()
    await changeStock(productId, fromId, 5000).run()
    const payload = body(fromId, toId, productId)

    const created = await call('POST', '/transfer-docs', { cookie, body: payload })
    const again = await call('POST', '/transfer-docs', { cookie, body: payload })

    expect(created.status).toBe(201)
    expect(TransferDoc.parse(await created.json())).toMatchObject({ status: 'DONE', toWarehouseId: toId })
    expect(again.status).toBe(200)
    expect(await quantityOf(productId, fromId)).toBe(3000)
    expect(await quantityOf(productId, toId)).toBe(2000)
    const list = TransferDocList.parse(await (await call('GET', '/transfer-docs', { cookie })).json())
    expect(list.items).toMatchObject([{ id: payload.id, itemCount: 1 }])
    expect((await call('GET', `/transfer-docs/${payload.id}`, { cookie })).status).toBe(200)
  })

  it('R3: chuyển vượt tồn 409 INSUFFICIENT_STOCK và tồn hai kho không đổi', async () => {
    const { fromId, toId, cookie } = await adminInStore()
    const productId = await createProduct()
    await changeStock(productId, fromId, 1000).run()

    const response = await call('POST', '/transfer-docs', {
      cookie,
      body: body(fromId, toId, productId, 1001),
    })

    expect(response.status).toBe(409)
    expect(await response.json()).toMatchObject({ error: { code: 'INSUFFICIENT_STOCK' } })
    expect(await quantityOf(productId, fromId)).toBe(1000)
    expect(await quantityOf(productId, toId)).toBeUndefined()
  })

  it('dữ liệu sai 400: kho trùng, không dòng, trùng hàng, số lượng 0', async () => {
    const { fromId, toId, cookie } = await adminInStore()
    const productId = await createProduct()
    const base = body(fromId, toId, productId)
    const line = { productId, quantity: 1000 }

    for (const bad of [
      { ...base, toWarehouseId: fromId },
      { ...base, items: [] },
      { ...base, items: [line, line] },
      { ...base, items: [{ ...line, quantity: 0 }] },
    ]) {
      expect((await call('POST', '/transfer-docs', { cookie, body: bad })).status).toBe(400)
    }
  })

  it('R12: User không tạo, không xem được phiếu chuyển (403)', async () => {
    const storeId = await createStore()
    const user = await createUser()
    await assignStores(user.id, storeId)
    const cookie = await cookieFor(user.username)

    const created = await call('POST', '/transfer-docs', {
      cookie,
      body: body(
        await createWarehouse({ storeId }),
        await createWarehouse({ storeId }),
        await createProduct(),
      ),
    })
    const listed = await call('GET', '/transfer-docs', { cookie })

    expect(created.status).toBe(403)
    expect(listed.status).toBe(403)
  })
})
