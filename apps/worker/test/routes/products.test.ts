import { ProductForAdmin, ProductList } from '@kimhuyhoang/shared'
import { describe, expect, it } from 'vitest'
import { call, cookieFor } from '../factories/http'
import { createUser } from '../factories/users'

const cookieOf = async (role: 'ADMIN' | 'USER') => cookieFor((await createUser({ role })).username)

const body = (values: Record<string, unknown> = {}) => ({
  code: '',
  barcode: '',
  name: 'Bút bi',
  categoryId: null,
  unit: 'cây',
  salePrice: 5000,
  costPrice: 3000,
  minStock: 0,
  note: '',
  ...values,
})

async function createOk(cookie: string, values: Record<string, unknown> = {}) {
  const response = await call('POST', '/products', { cookie, body: body(values) })
  expect(response.status).toBe(201)
  return ProductForAdmin.parse(await response.json())
}

const search = async (cookie: string, query: string) =>
  (await call('GET', `/products?${query}`, { cookie })).json()

describe('API hàng hoá', () => {
  it('Admin tạo, tìm bỏ dấu, sửa, ngừng kinh doanh, mở lại, xoá', async () => {
    const cookie = await cookieOf('ADMIN')
    const { id } = await createOk(cookie, { name: 'Cà phê sữa' })
    const idsFor = async (query: string) =>
      ProductList.parse(await search(cookie, query)).items.map((product) => product.id)
    expect(await idsFor('q=ca%20phe')).toEqual([id])

    const patched = await call('PATCH', `/products/${id}`, { cookie, body: { salePrice: 7000 } })
    expect(await patched.json()).toMatchObject({ salePrice: 7000, costPrice: 3000 })

    expect((await call('POST', `/products/${id}/deactivate`, { cookie })).status).toBe(204)
    expect(await idsFor('q=ca%20phe')).toEqual([])
    expect(await idsFor('q=ca%20phe&status=inactive')).toEqual([id])
    expect((await call('POST', `/products/${id}/activate`, { cookie })).status).toBe(204)

    expect((await call('DELETE', `/products/${id}`, { cookie })).status).toBe(204)
    expect((await call('GET', `/products/${id}`, { cookie })).status).toBe(404)
  })

  it('R12: nhân viên không nhận giá vốn ở cả danh sách lẫn chi tiết', async () => {
    const { id } = await createOk(await cookieOf('ADMIN'), { name: 'Giấu giá vốn' })
    const cookie = await cookieOf('USER')

    const list = await search(cookie, 'q=giau')
    const detail = await (await call('GET', `/products/${id}`, { cookie })).json()

    expect(list).toMatchObject({ items: [{ id, salePrice: 5000 }] })
    expect(JSON.stringify([list, detail])).not.toContain('costPrice')
  })

  it('R12: nhân viên không tạo, sửa, xoá, ngừng được', async () => {
    const { id } = await createOk(await cookieOf('ADMIN'))
    const cookie = await cookieOf('USER')

    const writes = await Promise.all([
      call('POST', '/products', { cookie, body: body() }),
      call('PATCH', `/products/${id}`, { cookie, body: { name: 'Lén sửa' } }),
      call('DELETE', `/products/${id}`, { cookie }),
      call('POST', `/products/${id}/deactivate`, { cookie }),
    ])

    for (const response of writes) expect(response.status).toBe(403)
  })

  it('trùng mã, mã vạch: 409 theo định dạng lỗi chung', async () => {
    const cookie = await cookieOf('ADMIN')
    await createOk(cookie, { code: 'X1', barcode: '999' })

    for (const [values, code] of [
      [{ code: 'x1' }, 'DUPLICATE_PRODUCT_CODE'],
      [{ barcode: '999' }, 'DUPLICATE_BARCODE'],
    ] as const) {
      const response = await call('POST', '/products', { cookie, body: body(values) })
      expect(response.status).toBe(409)
      expect(await response.json()).toMatchObject({ error: { code } })
    }
  })

  it.each([
    ['R9: giá lẻ', 'POST', '/products', body({ salePrice: 1.5 })],
    ['thiếu tên', 'POST', '/products', body({ name: '' })],
    ['R6: chỉ gửi giá vốn để sửa', 'PATCH', '/products/x', { costPrice: 1 }],
    ['trạng thái lạ', 'GET', '/products?status=deleted', undefined],
    ['quá giới hạn trang', 'GET', '/products?limit=500', undefined],
  ])('%s: 400', async (_label, method, path, payload) => {
    const response = await call(method, path, { cookie: await cookieOf('ADMIN'), body: payload })

    expect(response.status).toBe(400)
    expect(await response.json()).toMatchObject({ error: { code: 'VALIDATION_ERROR' } })
  })
})
