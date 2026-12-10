import { newUuid } from '@kimhuyhoang/shared'
import { eq } from 'drizzle-orm'
import { beforeAll, describe, expect, it } from 'vitest'
import { inventoryDocs, stockMovements } from '../src/db/schema/inventory'
import { changeStock, createProduct, createStore, db, quantityOf } from './factories/catalog'
import { createTestDocsTable, saveTestDoc } from './factories/documents'
import { adminInStore, call } from './factories/http'

beforeAll(createTestDocsTable)

describe('đồng thời', () => {
  it('R4: hai request cùng xuất món còn 1 cái thì chỉ một request thành công', async () => {
    const { warehouseId, cookie } = await adminInStore()
    const last = await createProduct()
    await changeStock(last, warehouseId, 1000).run()
    const ids = [newUuid(), newUuid()]
    const exportLast = (id: string) =>
      call('POST', '/export-docs', {
        cookie,
        body: {
          id,
          warehouseId,
          reason: 'INTERNAL_USE',
          note: '',
          items: [{ productId: last, quantity: 1000 }],
        },
      })

    const responses = await Promise.all(ids.map(exportLast))

    expect(responses.map((r) => r.status).sort()).toEqual([201, 409])
    const loser = responses.find((r) => r.status === 409)
    expect(await loser?.json()).toMatchObject({ error: { code: 'INSUFFICIENT_STOCK' } })
    expect(await quantityOf(last, warehouseId)).toBe(0)
    // Request thua không để lại phiếu dở dang hay dòng sổ.
    const winner = ids[responses.findIndex((r) => r.status === 201)]
    expect(await db.select({ id: inventoryDocs.id }).from(inventoryDocs)).toEqual([{ id: winner }])
    expect(
      await db
        .select({
          refId: stockMovements.refId,
          change: stockMovements.quantityChange,
          after: stockMovements.quantityAfter,
        })
        .from(stockMovements)
        .where(eq(stockMovements.productId, last)),
    ).toEqual([{ refId: winner, change: -1000, after: 0 }])
  })

  it('R8: nhiều chứng từ lưu đồng thời nhận số liên tiếp, không trùng', async () => {
    const storeId = await createStore({ code: 'CH09' })

    const numbers = await Promise.all(Array.from({ length: 20 }, () => saveTestDoc(storeId, 'HD')))

    expect(numbers.sort()).toEqual(
      Array.from({ length: 20 }, (_, i) => `HD-CH09-${String(i + 1).padStart(6, '0')}`),
    )
  })
})
