import { newUuid } from '@kimhuyhoang/shared'
import { describe, expect, it } from 'vitest'
import { createProduct } from '../factories/catalog'
import { call, cookieFor } from '../factories/http'
import { createUser } from '../factories/users'

const row = (values: object = {}) => ({
  id: newUuid(),
  code: '',
  barcode: '',
  name: 'Hàng nhập',
  categoryId: null,
  unit: 'cái',
  salePrice: 1000,
  costPrice: 500,
  minStock: 0,
  note: '',
  ...values,
})

const post = async (role: 'ADMIN' | 'USER', rows: object[]) => {
  const cookie = await cookieFor((await createUser({ role })).username)
  return call('POST', '/products/import', { cookie, body: { rows } })
}

describe('API nhập hàng hoá hàng loạt', () => {
  it('Admin gửi một lô đủ 200 dòng; dòng trùng mã được trả về', async () => {
    await createProduct({ code: 'DACO' })
    const taken = row({ code: 'daco' })

    const response = await post('ADMIN', [taken, ...Array.from({ length: 199 }, () => row())])

    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ failed: [{ id: taken.id, reason: 'DUPLICATE_PRODUCT_CODE' }] })
  })

  it('R12: nhân viên không nhập được', async () => {
    expect((await post('USER', [row()])).status).toBe(403)
  })

  it('R9: số lẻ, lô quá 200 dòng, id không phải UUID v7 → 400', async () => {
    expect((await post('ADMIN', [row({ salePrice: 1.5 })])).status).toBe(400)
    expect(
      (
        await post(
          'ADMIN',
          Array.from({ length: 201 }, () => row()),
        )
      ).status,
    ).toBe(400)
    expect((await post('ADMIN', [row({ id: 'abc' })])).status).toBe(400)
  })
})
