import { SpikeSale } from '@kimhuyhoang/shared'
import { env, exports } from 'cloudflare:workers'
import { describe, expect, it } from 'vitest'
import { app } from '../../src/app'
import { seedStock, stockOf } from '../factories/spike-stock'

const PATH = '/api/v1/system/spike-sale'
const ID = '01900000-0000-7000-8000-000000000001'

const request = (body: unknown): RequestInit => ({
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
})

const post = (body: unknown) => exports.default.fetch(`http://localhost${PATH}`, request(body))

describe('POST /api/v1/system/spike-sale', () => {
  it('trả 201 kèm hoá đơn', async () => {
    const productId = await seedStock(1000)

    const response = await post({ id: ID, lines: [{ productId, quantityMilli: 1000 }] })

    expect(response.status).toBe(201)
    expect(SpikeSale.strict().parse(await response.json()).id).toBe(ID)
  })

  it('R3: bán vượt tồn trả 409 INSUFFICIENT_STOCK', async () => {
    const productId = await seedStock(1000)

    const response = await post({
      id: '01900000-0000-7000-8000-000000000002',
      lines: [{ productId, quantityMilli: 1001 }],
    })

    expect(response.status).toBe(409)
    expect(await response.json()).toMatchObject({ error: { code: 'INSUFFICIENT_STOCK' } })
  })

  const line = { productId: 'p', quantityMilli: 1000 }

  it.each([
    ['id không phải UUID v7', { id: 'x', lines: [line] }],
    ['id là UUID v4', { id: '3f2b8c1e-9a4d-4e6f-8b21-5c7d9e0f1a2b', lines: [line] }],
    ['id là ULID', { id: '01ARZ3NDEKTSV4RRFFQ69G5FAV', lines: [line] }],
    ['không có dòng', { id: ID, lines: [] }],
    ['quá 20 dòng', { id: ID, lines: Array.from({ length: 21 }, () => line) }],
    ['R9: số lượng không nguyên', { id: ID, lines: [{ ...line, quantityMilli: 1.5 }] }],
    ['số lượng âm', { id: ID, lines: [{ ...line, quantityMilli: -1 }] }],
  ])('trả 400 khi %s', async (_name, body) => {
    expect((await post(body)).status).toBe(400)
  })

  it('trả 404 và không ghi gì khi cờ không bật', async () => {
    const productId = await seedStock(1000)
    const body = { id: '01900000-0000-7000-8000-000000000003', lines: [{ productId, quantityMilli: 1000 }] }

    const response = await app.request(PATH, request(body), { DB: env.DB })

    expect(response.status).toBe(404)
    expect(await stockOf(productId)).toBe(1000)
  })
})
