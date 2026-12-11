import { CancelledDoc, ImportDoc, newUuid } from '@kimhuyhoang/shared'
import { describe, expect, it } from 'vitest'
import { createProduct, createStore, createWarehouse, quantityOf } from '../factories/catalog'
import { call, cookieFor } from '../factories/http'
import { assignStores, createUser } from '../factories/users'

async function admin() {
  const storeId = await createStore({ code: `S${newUuid().slice(-8)}` })
  const warehouseId = await createWarehouse({ storeId })
  const cookie = await cookieFor((await createUser({ role: 'ADMIN' })).username)
  expect((await call('POST', '/auth/current-store', { cookie, body: { storeId } })).status).toBe(204)
  return { storeId, warehouseId, cookie }
}

async function importStock(cookie: string, warehouseId: string, productId: string, quantity: number) {
  const id = newUuid()
  const response = await call('POST', '/import-docs', {
    cookie,
    body: {
      id,
      warehouseId,
      reason: 'PURCHASE',
      supplierName: '',
      note: '',
      status: 'DONE',
      items: [{ productId, quantity, unitPrice: 100 }],
    },
  })
  expect(response.status).toBe(201)
  return id
}

describe('API huỷ phiếu kho', () => {
  it('R5: huỷ phiếu nhập 200, tồn về 0; huỷ lần hai 409; thiếu lý do 400', async () => {
    const { warehouseId, cookie } = await admin()
    const productId = await createProduct()
    const id = await importStock(cookie, warehouseId, productId, 4000)

    const missing = await call('POST', `/inventory-docs/${id}/cancel`, { cookie, body: { reason: '  ' } })
    const done = await call('POST', `/inventory-docs/${id}/cancel`, { cookie, body: { reason: 'Nhập nhầm' } })
    const again = await call('POST', `/inventory-docs/${id}/cancel`, {
      cookie,
      body: { reason: 'Nhập nhầm' },
    })

    expect(missing.status).toBe(400)
    expect(done.status).toBe(200)
    expect(CancelledDoc.parse(await done.json())).toMatchObject({ id, status: 'CANCELLED' })
    expect(again.status).toBe(409)
    expect(await quantityOf(productId, warehouseId)).toBe(0)
  })

  it('R3: huỷ làm tồn âm trả 409 INSUFFICIENT_STOCK; phiếu không có trả 404', async () => {
    const { warehouseId, cookie } = await admin()
    const productId = await createProduct()
    const id = await importStock(cookie, warehouseId, productId, 4000)
    const exported = await call('POST', '/export-docs', {
      cookie,
      body: {
        id: newUuid(),
        warehouseId,
        reason: 'DISPOSAL',
        note: '',
        items: [{ productId, quantity: 3000 }],
      },
    })
    expect(exported.status).toBe(201)

    const blocked = await call('POST', `/inventory-docs/${id}/cancel`, { cookie, body: { reason: 'x' } })
    const missing = await call('POST', `/inventory-docs/${newUuid()}/cancel`, {
      cookie,
      body: { reason: 'x' },
    })

    expect(blocked.status).toBe(409)
    expect(await blocked.json()).toMatchObject({ error: { code: 'INSUFFICIENT_STOCK' } })
    expect(missing.status).toBe(404)
  })

  it('R5: đọc lại phiếu đã huỷ qua API thấy người huỷ, thời điểm, lý do', async () => {
    const { warehouseId, cookie } = await admin()
    const productId = await createProduct()
    const id = await importStock(cookie, warehouseId, productId, 1000)
    const cancelled = await call('POST', `/inventory-docs/${id}/cancel`, {
      cookie,
      body: { reason: 'Nhập nhầm' },
    })
    const { cancelledAt } = CancelledDoc.parse(await cancelled.json())

    const response = await call('GET', `/import-docs/${id}`, { cookie })

    expect(response.status).toBe(200)
    const { cancellation } = ImportDoc.parse(await response.json())
    expect(cancellation).toMatchObject({ cancelledAt, reason: 'Nhập nhầm' })
    expect(cancellation?.cancelledByName).toBeTruthy()
  })

  it('R12: User không huỷ được phiếu (403)', async () => {
    const storeId = await createStore()
    const user = await createUser()
    await assignStores(user.id, storeId)
    const cookie = await cookieFor(user.username)

    const response = await call('POST', `/inventory-docs/${newUuid()}/cancel`, {
      cookie,
      body: { reason: 'x' },
    })

    expect(response.status).toBe(403)
  })
})
