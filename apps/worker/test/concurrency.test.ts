import { newUuid } from '@kimhuyhoang/shared'
import { eq } from 'drizzle-orm'
import { beforeAll, describe, expect, it } from 'vitest'
import { customerDebtLedger } from '../src/db/schema/customers'
import { inventoryDocs, stockMovements } from '../src/db/schema/inventory'
import { invoiceItems } from '../src/db/schema/sales'
import { changeStock, createProduct, createStore, db, quantityOf } from './factories/catalog'
import { createDebtor } from './factories/customers'
import { createTestDocsTable, saveTestDoc } from './factories/documents'
import { adminInStore, call } from './factories/http'

beforeAll(createTestDocsTable)

/** Cửa hàng mới với kho bán mặc định và một người đang đăng nhập. */
const cashier = () => adminInStore({ isDefaultForStore: true })

const cashSale = (id: string, productId: string) => ({
  id,
  customerId: null as string | null,
  items: [{ productId, quantity: 1000, unitPrice: 10_000, discount: 0 }],
  discount: 0,
  paidCash: 10_000,
  paidTransfer: 0,
})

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

  it('R4: hai request cùng bán món còn 1 cái thì chỉ một hoá đơn được lưu', async () => {
    const { warehouseId, cookie } = await cashier()
    const last = await createProduct()
    await changeStock(last, warehouseId, 1000).run()

    const responses = await Promise.all(
      [newUuid(), newUuid()].map((id) => call('POST', '/invoices', { cookie, body: cashSale(id, last) })),
    )

    expect(responses.map((r) => r.status).sort()).toEqual([201, 409])
    expect(await quantityOf(last, warehouseId)).toBe(0)
    expect(await db.select().from(invoiceItems).where(eq(invoiceItems.productId, last))).toHaveLength(1)
  })

  it('R4, R11: hai đơn ghi nợ cùng lúc không lách được hạn mức', async () => {
    const { warehouseId, cookie } = await cashier()
    const productId = await createProduct()
    await changeStock(productId, warehouseId, 5000).run()
    const customerId = await createDebtor(10_000)

    const responses = await Promise.all(
      [newUuid(), newUuid()].map((id) =>
        call('POST', '/invoices', {
          cookie,
          body: { ...cashSale(id, productId), customerId, paidCash: 0 },
        }),
      ),
    )

    expect(responses.map((r) => r.status).sort()).toEqual([201, 409])
    expect(await quantityOf(productId, warehouseId)).toBe(4000)
    expect(
      await db.select().from(customerDebtLedger).where(eq(customerDebtLedger.customerId, customerId)),
    ).toMatchObject([{ amount: 10_000 }])
  })

  it('R13: cùng một hoá đơn gửi hai lần cùng lúc chỉ lưu và trừ kho một lần', async () => {
    const { warehouseId, cookie } = await cashier()
    const productId = await createProduct()
    await changeStock(productId, warehouseId, 5000).run()
    const body = cashSale(newUuid(), productId)

    const responses = await Promise.all(
      [body, body].map((b) => call('POST', '/invoices', { cookie, body: b })),
    )

    expect(responses.map((r) => r.status).sort()).toEqual([200, 201])
    expect(await quantityOf(productId, warehouseId)).toBe(4000)
  })

  it('R8: nhiều chứng từ lưu đồng thời nhận số liên tiếp, không trùng', async () => {
    const storeId = await createStore({ code: 'CH09' })

    const numbers = await Promise.all(Array.from({ length: 20 }, () => saveTestDoc(storeId, 'HD')))

    expect(numbers.sort()).toEqual(
      Array.from({ length: 20 }, (_, i) => `HD-CH09-${String(i + 1).padStart(6, '0')}`),
    )
  })
})
