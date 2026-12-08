import { Store, StoreList, Warehouse, WarehouseList } from '@kimhuyhoang/shared'
import { describe, expect, it } from 'vitest'
import { createStore, createWarehouse } from '../factories/catalog'
import { call, cookieFor } from '../factories/http'
import { createUser } from '../factories/users'

const adminCookie = async () => cookieFor((await createUser({ role: 'ADMIN' })).username)

const newStore = {
  code: 'api1',
  name: 'Cửa hàng API',
  address: '',
  phone: '',
  receiptFooter: '',
  warehouseName: 'Kho API',
}

describe('API cửa hàng và kho', () => {
  it('tạo cửa hàng 201 kèm kho mặc định; trùng mã 409', async () => {
    const cookie = await adminCookie()

    const response = await call('POST', '/stores', { cookie, body: newStore })

    expect(response.status).toBe(201)
    const store = Store.parse(await response.json())
    expect(store.code).toBe('API1')
    const list = WarehouseList.parse(await (await call('GET', '/warehouses?limit=200', { cookie })).json())
    expect(list.items.filter((w) => w.storeId === store.id)).toMatchObject([{ isDefaultForStore: true }])
    const stores = StoreList.parse(await (await call('GET', '/stores?limit=200', { cookie })).json())
    expect(stores.items).toContainEqual(store)

    const again = await call('POST', '/stores', { cookie, body: newStore })
    expect(again.status).toBe(409)
    expect(await again.json()).toMatchObject({ error: { code: 'DUPLICATE_STORE_CODE' } })
  })

  it('sửa, ngừng, mở lại cửa hàng', async () => {
    const cookie = await adminCookie()
    const id = await createStore()

    const updated = await call('PATCH', `/stores/${id}`, { cookie, body: { phone: '0909' } })

    expect(Store.parse(await updated.json()).phone).toBe('0909')
    expect((await call('POST', `/stores/${id}/deactivate`, { cookie })).status).toBe(204)
    expect((await call('POST', `/stores/${id}/activate`, { cookie })).status).toBe(204)
    expect((await call('POST', '/stores/khong-co/deactivate', { cookie })).status).toBe(404)
  })

  it('thêm, sửa, đổi mặc định, ngừng và mở lại kho', async () => {
    const cookie = await adminCookie()
    const storeId = await createStore()
    const main = await createWarehouse({ storeId, isDefaultForStore: true })
    const body = { storeId, name: 'Kho phụ', address: '', allowNegativeStock: false }

    const created = await call('POST', '/warehouses', { cookie, body })
    expect(created.status).toBe(201)
    const { id } = Warehouse.parse(await created.json())
    const updated = await call('PATCH', `/warehouses/${id}`, { cookie, body: { allowNegativeStock: true } })
    expect(Warehouse.parse(await updated.json()).allowNegativeStock).toBe(true)

    const blocked = await call('POST', `/warehouses/${main}/deactivate`, { cookie })
    expect(blocked.status).toBe(409)
    expect(await blocked.json()).toMatchObject({ error: { code: 'DEFAULT_WAREHOUSE_REQUIRED' } })

    expect((await call('POST', `/warehouses/${id}/set-default`, { cookie })).status).toBe(204)
    expect((await call('POST', `/warehouses/${main}/deactivate`, { cookie })).status).toBe(204)
    expect((await call('POST', `/warehouses/${main}/activate`, { cookie })).status).toBe(204)
  })

  it('dữ liệu sai: 400', async () => {
    const cookie = await adminCookie()

    const badCode = await call('POST', '/stores', { cookie, body: { ...newStore, code: 'a b' } })
    const nothing = await call('PATCH', '/warehouses/x', { cookie, body: {} })

    expect(badCode.status).toBe(400)
    expect(nothing.status).toBe(400)
  })
})
