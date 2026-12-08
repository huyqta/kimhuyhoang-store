import { Category, CategoryList } from '@kimhuyhoang/shared'
import { describe, expect, it } from 'vitest'
import { call, cookieFor } from '../factories/http'
import { createUser } from '../factories/users'

const cookieOf = async (role: 'ADMIN' | 'USER') => cookieFor((await createUser({ role })).username)

const post = (cookie: string, body: unknown) => call('POST', '/categories', { cookie, body })

async function createOk(cookie: string, name: string, parentId: string | null = null) {
  const response = await post(cookie, { name, parentId })
  expect(response.status).toBe(201)
  return Category.parse(await response.json())
}

const list = async (cookie: string) =>
  CategoryList.parse(await (await call('GET', '/categories', { cookie })).json())

describe('API nhóm hàng', () => {
  it('Admin tạo, sửa, xoá; danh sách phản ánh đúng', async () => {
    const cookie = await cookieOf('ADMIN')
    const parent = await createOk(cookie, 'Gia dụng')
    const child = await createOk(cookie, '  Nồi   cơm ', parent.id)
    expect(child).toMatchObject({ name: 'Nồi cơm', parentId: parent.id })

    const patched = await call('PATCH', `/categories/${child.id}`, { cookie, body: { name: 'Nồi' } })
    expect(patched.status).toBe(200)
    expect(await patched.json()).toEqual({ id: child.id, name: 'Nồi', parentId: parent.id })

    expect((await call('DELETE', `/categories/${child.id}`, { cookie })).status).toBe(204)
    const { items } = await list(cookie)
    expect(items.map((category) => category.id)).toContain(parent.id)
    expect(items.map((category) => category.id)).not.toContain(child.id)
  })

  it('R12: nhân viên xem được nhưng không tạo, sửa, xoá được', async () => {
    const category = await createOk(await cookieOf('ADMIN'), 'Điện máy')
    const cookie = await cookieOf('USER')

    expect((await list(cookie)).items).toContainEqual(category)
    const writes = [
      post(cookie, { name: 'Lén thêm', parentId: null }),
      call('PATCH', `/categories/${category.id}`, { cookie, body: { name: 'Lén sửa' } }),
      call('DELETE', `/categories/${category.id}`, { cookie }),
    ]
    for (const response of await Promise.all(writes)) expect(response.status).toBe(403)
  })

  it('trả 409 theo định dạng lỗi chung khi trùng tên, tạo vòng, còn nhóm con', async () => {
    const cookie = await cookieOf('ADMIN')
    const parent = await createOk(cookie, 'Thực phẩm')
    const child = await createOk(cookie, 'Đồ khô', parent.id)

    const duplicate = await post(cookie, { name: 'thực phẩm', parentId: null })
    const cycle = await call('PATCH', `/categories/${parent.id}`, { cookie, body: { parentId: child.id } })
    const inUse = await call('DELETE', `/categories/${parent.id}`, { cookie })

    for (const [response, code] of [
      [duplicate, 'DUPLICATE_CATEGORY_NAME'],
      [cycle, 'CATEGORY_CYCLE'],
      [inUse, 'CATEGORY_IN_USE'],
    ] as const) {
      expect(response.status).toBe(409)
      expect(await response.json()).toMatchObject({ error: { code } })
    }
  })

  it.each([
    ['thiếu parentId', { name: 'Thiếu' }],
    ['tên toàn khoảng trắng', { name: '   ', parentId: null }],
  ])('tạo nhóm %s: 400', async (_label, body) => {
    const response = await post(await cookieOf('ADMIN'), body)

    expect(response.status).toBe(400)
    expect(await response.json()).toMatchObject({ error: { code: 'VALIDATION_ERROR' } })
  })

  it('sửa với body rỗng: 400; sửa nhóm không tồn tại: 404', async () => {
    const cookie = await cookieOf('ADMIN')

    expect((await call('PATCH', '/categories/khong-co', { cookie, body: {} })).status).toBe(400)
    const missing = await call('PATCH', '/categories/khong-co', { cookie, body: { name: 'x' } })
    expect(missing.status).toBe(404)
  })
})
