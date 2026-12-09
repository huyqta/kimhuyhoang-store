import { describe, expect, it } from 'vitest'
import { createProduct, createStore } from '../factories/catalog'
import { call, cookieFor } from '../factories/http'
import { assignStores, createUser } from '../factories/users'

const adminCookie = async () => cookieFor((await createUser({ role: 'ADMIN' })).username)

/** Nhân viên chỉ được gán một cửa hàng nên phiên tự chọn cửa hàng đó. */
async function staffCookie(storeId: string) {
  const user = await createUser()
  await assignStores(user.id, storeId)
  return cookieFor(user.username)
}

describe('API giá bán theo cửa hàng', () => {
  it('R12: Admin đặt hai giá; mỗi nhân viên chỉ nhận giá của cửa hàng mình', async () => {
    const [first, second] = [await createStore(), await createStore()]
    const id = await createProduct({ salePrice: 5000 })
    const cookie = await adminCookie()
    const prices = [
      { storeId: first, salePrice: 6123 },
      { storeId: second, salePrice: 7456 },
    ]

    const saved = await call('PATCH', `/products/${id}/store-prices`, { cookie, body: { prices } })
    expect(saved.status).toBe(200)
    const read = await call('GET', `/products/${id}/store-prices`, { cookie })
    expect(await read.json()).toEqual({ items: expect.arrayContaining(prices) as unknown })

    const detail = await call('GET', `/products/${id}`, { cookie: await staffCookie(first) })
    const body = await detail.text()
    expect(JSON.parse(body)).toMatchObject({ salePrice: 5000, storeSalePrice: 6123 })
    expect(body).not.toContain('7456')
  })

  it('R12: nhân viên không đọc, không ghi được giá riêng', async () => {
    const storeId = await createStore()
    const id = await createProduct()
    const cookie = await staffCookie(storeId)
    const body = { prices: [{ storeId, salePrice: 1 }] }

    expect((await call('GET', `/products/${id}/store-prices`, { cookie })).status).toBe(403)
    expect((await call('PATCH', `/products/${id}/store-prices`, { cookie, body })).status).toBe(403)
  })

  it('ghi cho hàng hoặc cửa hàng không tồn tại → 404', async () => {
    const cookie = await adminCookie()
    const patch = async (productId: string, storeId: string) => {
      const body = { prices: [{ storeId, salePrice: 1 }] }
      return (await call('PATCH', `/products/${productId}/store-prices`, { cookie, body })).status
    }

    expect(await patch('khong-co', await createStore())).toBe(404)
    expect(await patch(await createProduct(), 'khong-co')).toBe(404)
  })

  it('hàng không tồn tại → 404; giá không hợp lệ → 400', async () => {
    const storeId = await createStore()
    const cookie = await adminCookie()

    const missing = await call('GET', '/products/khong-co/store-prices', { cookie })
    const invalid = await call('PATCH', `/products/${await createProduct()}/store-prices`, {
      cookie,
      body: { prices: [{ storeId, salePrice: -1 }] },
    })

    expect(missing.status).toBe(404)
    expect(invalid.status).toBe(400)
  })
})
