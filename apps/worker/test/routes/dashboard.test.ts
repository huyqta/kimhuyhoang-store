import { Dashboard, StoreComparison } from '@kimhuyhoang/shared'
import { describe, expect, it } from 'vitest'
import { adminInStore, call, cookieFor } from '../factories/http'
import { assignStores, createUser } from '../factories/users'

async function staffCookie(storeId: string) {
  const staff = await createUser()
  await assignStores(staff.id, storeId)
  return cookieFor(staff.username)
}

describe('GET /dashboard', () => {
  it('nhân viên nhận số liệu hôm nay, không có giá vốn (R12)', async () => {
    const { storeId } = await adminInStore()

    const response = await call('GET', '/dashboard', { cookie: await staffCookie(storeId) })

    expect(response.status).toBe(200)
    const body = await response.text()
    expect(Dashboard.parse(JSON.parse(body))).toMatchObject({ revenue: 0, invoiceCount: 0, returnTotal: 0 })
    expect(body).not.toContain('costPrice')
  })
})

describe('GET /dashboard/stores', () => {
  it('Admin nhận một dòng cho mỗi cửa hàng', async () => {
    const { storeId, cookie } = await adminInStore()

    const response = await call('GET', '/dashboard/stores', { cookie })

    expect(response.status).toBe(200)
    const { items } = StoreComparison.parse(await response.json())
    expect(items.map((item) => item.storeId)).toContain(storeId)
  })

  it('R12: nhân viên không được xem so sánh giữa các cửa hàng', async () => {
    const { storeId } = await adminInStore()

    const response = await call('GET', '/dashboard/stores', { cookie: await staffCookie(storeId) })

    expect(response.status).toBe(403)
  })
})
