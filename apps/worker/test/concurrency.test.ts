import { exports } from 'cloudflare:workers'
import { beforeAll, describe, expect, it } from 'vitest'
import { createStore } from './factories/catalog'
import { createTestDocsTable, saveTestDoc } from './factories/documents'
import { invoiceExists, movementsOf, seedStock, stockOf } from './factories/spike-stock'

const sell = (id: string, productId: string) =>
  exports.default.fetch('http://localhost/api/v1/system/spike-sale', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ id, lines: [{ productId, quantityMilli: 1000 }] }),
  })

beforeAll(createTestDocsTable)

describe('đồng thời', () => {
  it('R4: hai request cùng mua món còn 1 cái thì chỉ một request thành công', async () => {
    const last = await seedStock(1000)

    const ids = ['01900000-0000-7000-8000-0000000000ee', '01900000-0000-7000-8000-0000000000ff']

    const responses = await Promise.all(ids.map((id) => sell(id, last)))

    expect(responses.map((r) => r.status).sort()).toEqual([201, 409])
    expect(await stockOf(last)).toBe(0)
    // Request thua không để lại hoá đơn dở dang.
    const winner = ids[responses.findIndex((r) => r.status === 201)]
    expect(await Promise.all(ids.map(invoiceExists))).toEqual(ids.map((id) => id === winner))
    expect(await movementsOf(last)).toEqual([
      { invoice_id: winner, quantity_change: -1000, quantity_after: 0 },
    ])
  })

  it('R8: nhiều chứng từ lưu đồng thời nhận số liên tiếp, không trùng', async () => {
    const storeId = await createStore({ code: 'CH09' })

    const numbers = await Promise.all(Array.from({ length: 20 }, () => saveTestDoc(storeId, 'HD')))

    expect(numbers.sort()).toEqual(
      Array.from({ length: 20 }, (_, i) => `HD-CH09-${String(i + 1).padStart(6, '0')}`),
    )
  })
})
