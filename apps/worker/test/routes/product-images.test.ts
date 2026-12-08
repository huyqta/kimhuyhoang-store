import { ProductForAdmin } from '@kimhuyhoang/shared'
import { describe, expect, it } from 'vitest'
import { createProduct } from '../factories/catalog'
import { call, cookieFor } from '../factories/http'
import { PNG } from '../factories/images'
import { createUser } from '../factories/users'

const cookieOf = async (role: 'ADMIN' | 'USER') => cookieFor((await createUser({ role })).username)

const upload = (id: string, cookie: string, contentType = 'image/png', raw: BodyInit = PNG) =>
  call('PUT', `/products/${id}/image`, { cookie, raw, headers: { 'content-type': contentType } })

async function uploadOk(cookie: string) {
  const id = await createProduct()
  const response = await upload(id, cookie)
  expect(response.status).toBe(200)
  return { id, imageKey: ProductForAdmin.parse(await response.json()).imageKey }
}

describe('API ảnh hàng hoá', () => {
  it('Admin tải lên; ảnh xem được, cache lâu, chỉ cho riêng trình duyệt', async () => {
    const { id, imageKey } = await uploadOk(await cookieOf('ADMIN'))

    const image = await call('GET', `/product-images/${imageKey}`, { cookie: await cookieOf('USER') })

    expect(image.status).toBe(200)
    expect(image.headers.get('content-type')).toBe('image/png')
    expect(image.headers.get('cache-control')).toBe('private, max-age=31536000, immutable')
    expect(image.headers.get('x-content-type-options')).toBe('nosniff')
    expect(new Uint8Array(await image.arrayBuffer())).toEqual(PNG)
    const list = await call('GET', `/products/${id}`, { cookie: await cookieOf('USER') })
    expect(await list.json()).toMatchObject({ imageKey })
  })

  it('chưa đăng nhập không xem được ảnh', async () => {
    const { imageKey } = await uploadOk(await cookieOf('ADMIN'))

    expect((await call('GET', `/product-images/${imageKey}`)).status).toBe(401)
  })

  it('R12: nhân viên không tải lên hay gỡ ảnh được', async () => {
    const { id } = await uploadOk(await cookieOf('ADMIN'))
    const cookie = await cookieOf('USER')

    expect((await upload(id, cookie)).status).toBe(403)
    expect((await call('DELETE', `/products/${id}/image`, { cookie })).status).toBe(403)
  })

  it('Admin gỡ ảnh', async () => {
    const cookie = await cookieOf('ADMIN')
    const { id, imageKey } = await uploadOk(cookie)

    const removed = await call('DELETE', `/products/${id}/image`, { cookie })

    expect(removed.status).toBe(200)
    expect(await removed.json()).toMatchObject({ id, imageKey: '' })
    expect((await call('GET', `/product-images/${imageKey}`, { cookie })).status).toBe(404)
  })

  it.each([
    ['không phải ảnh', 'text/plain', 'xin chao'],
    ['giả làm ảnh', 'image/png', '<script></script>'],
    ['rỗng', 'image/png', ''],
  ])('%s: 400 theo định dạng lỗi chung', async (_label, contentType, raw) => {
    const response = await upload(await createProduct(), await cookieOf('ADMIN'), contentType, raw)

    expect(response.status).toBe(400)
    expect(await response.json()).toMatchObject({ error: { code: 'VALIDATION_ERROR' } })
  })

  it('hàng không tồn tại: 404', async () => {
    expect((await upload('khong-co', await cookieOf('ADMIN'))).status).toBe(404)
  })

  it('khác nguồn thì không tải lên được', async () => {
    const response = await call('PUT', `/products/${await createProduct()}/image`, {
      cookie: await cookieOf('ADMIN'),
      raw: PNG,
      headers: { 'content-type': 'image/png', origin: 'https://evil.example' },
    })

    expect(response.status).toBe(403)
  })
})
