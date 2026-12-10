import { PosCatalog } from '@kimhuyhoang/shared'
import { describe, expect, it } from 'vitest'
import { createProduct } from '../factories/catalog'
import { adminInStore, call } from '../factories/http'

describe('GET /pos/catalog', () => {
  it('R12: trả danh mục của cửa hàng đang làm việc, không có giá vốn kể cả với Admin', async () => {
    const { warehouseId, cookie } = await adminInStore({ isDefaultForStore: true })
    const id = await createProduct({ costPrice: 3000 })

    const response = await call('GET', '/pos/catalog', { cookie })

    expect(response.status).toBe(200)
    const body = await response.json()
    const catalog = PosCatalog.parse(body)
    expect(catalog.warehouseId).toBe(warehouseId)
    expect(catalog.items.map((item) => item.id)).toContain(id)
    expect(JSON.stringify(body)).not.toContain('costPrice')
  })

  it('since lấy phần thay đổi', async () => {
    const { cookie } = await adminInStore({ isDefaultForStore: true })
    await createProduct()

    const response = await call('GET', `/pos/catalog?since=${String(Date.now())}`, { cookie })

    expect(response.status).toBe(200)
    expect(PosCatalog.parse(await response.json()).items).toEqual([])
  })

  it('since không phải số thì 400', async () => {
    const { cookie } = await adminInStore({ isDefaultForStore: true })

    const response = await call('GET', '/pos/catalog?since=abc', { cookie })

    expect(response.status).toBe(400)
  })
})
