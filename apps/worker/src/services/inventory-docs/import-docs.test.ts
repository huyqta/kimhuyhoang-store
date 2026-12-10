import { type ImportDocContent, ImportDocQuery, newUuid } from '@kimhuyhoang/shared'
import { env } from 'cloudflare:workers'
import { eq, sql } from 'drizzle-orm'
import { beforeEach, describe, expect, it } from 'vitest'
import { products } from '../../db/schema/catalog'
import { docCounters } from '../../db/schema/documents'
import { inventoryDocs, stockMovements } from '../../db/schema/inventory'
import { stock } from '../../db/schema/stock'
import { createProduct, createStore, createWarehouse, db, quantityOf } from '../../../test/factories/catalog'
import { createUser, testDeps } from '../../../test/factories/users'
import type { Actor } from '../deps'
import { createImportDoc, getImportDoc, listImportDocs, updateImportDoc } from './index'

const { deps } = testDeps()

let storeId: string
let warehouseId: string
let admin: Actor

const actorFor = async (currentStoreId: string | null): Promise<Actor> => {
  const user = await createUser({ role: 'ADMIN' })
  return {
    userId: user.id,
    username: user.username,
    fullName: user.fullName,
    role: 'ADMIN',
    sessionId: '',
    currentStoreId,
  }
}

beforeEach(async () => {
  storeId = await createStore({ code: `S${newUuid().slice(-8)}` })
  warehouseId = await createWarehouse({ storeId })
  admin = await actorFor(storeId)
})

const content = (
  items: { productId: string; quantity: number; unitPrice: number }[],
  overrides: Partial<ImportDocContent> = {},
): ImportDocContent => ({
  warehouseId,
  reason: 'PURCHASE',
  supplierName: 'NCC A',
  note: '',
  items,
  status: 'DONE',
  ...overrides,
})

const save = (input: ImportDocContent, actor = admin, id = newUuid()) =>
  createImportDoc(deps, actor, { ...input, id })

const costOf = async (productId: string) =>
  (await db.select({ cost: products.costPrice }).from(products).where(eq(products.id, productId)))[0]?.cost

const ledgerSum = async (productId: string, warehouse = warehouseId) =>
  (
    await db
      .select({ total: sql<number>`COALESCE(SUM(${stockMovements.quantityChange}), 0)` })
      .from(stockMovements)
      .where(sql`${stockMovements.productId} = ${productId} AND ${stockMovements.warehouseId} = ${warehouse}`)
  )[0]?.total

describe('R6: giá vốn bình quân gia quyền', () => {
  it('R6: 50 × 3.000đ rồi nhập 100 × 3.600đ → tồn 150, giá vốn 3.400đ', async () => {
    const productId = await createProduct()
    await save(
      content([{ productId, quantity: 50_000, unitPrice: 3000 }], {
        reason: 'OPENING_STOCK',
        supplierName: '',
      }),
    )

    await save(content([{ productId, quantity: 100_000, unitPrice: 3600 }]))

    expect(await quantityOf(productId, warehouseId)).toBe(150_000)
    expect(await costOf(productId)).toBe(3400)
  })

  it('R6: làm tròn half-up ở bước cuối', async () => {
    const productId = await createProduct()
    await save(content([{ productId, quantity: 1000, unitPrice: 1 }]))

    await save(content([{ productId, quantity: 1000, unitPrice: 2 }]))

    expect(await costOf(productId)).toBe(2)
  })

  it('R6: tồn cũ tính chung mọi kho', async () => {
    const productId = await createProduct()
    const otherWarehouse = await createWarehouse({ storeId })
    await save(content([{ productId, quantity: 30_000, unitPrice: 1000 }], { warehouseId: otherWarehouse }))

    await save(content([{ productId, quantity: 10_000, unitPrice: 2000 }]))

    expect(await costOf(productId)).toBe(1250)
  })

  it('R6: hàng chưa có tồn lấy thẳng đơn giá nhập', async () => {
    const productId = await createProduct({ costPrice: 9999 })

    await save(content([{ productId, quantity: 2000, unitPrice: 700 }]))

    expect(await costOf(productId)).toBe(700)
  })

  it('R6: khách trả và kiểm kê thừa chỉ cộng tồn, không đổi giá vốn', async () => {
    const productId = await createProduct({ costPrice: 3000 })

    await save(content([{ productId, quantity: 5000, unitPrice: 0 }], { reason: 'CUSTOMER_RETURN' }))
    await save(content([{ productId, quantity: 5000, unitPrice: 0 }], { reason: 'STOCKTAKE_SURPLUS' }))

    expect(await costOf(productId)).toBe(3000)
    expect(await quantityOf(productId, warehouseId)).toBe(10_000)
  })

  it('R6: phiếu nháp không đổi tồn và giá vốn', async () => {
    const productId = await createProduct({ costPrice: 3000 })

    const { doc } = await save(content([{ productId, quantity: 5000, unitPrice: 9000 }], { status: 'DRAFT' }))

    expect(doc.status).toBe('DRAFT')
    expect(await quantityOf(productId, warehouseId)).toBeUndefined()
    expect(await costOf(productId)).toBe(3000)
  })
})

describe('phiếu nhập', () => {
  it('R1: hoàn thành ghi sổ kho kèm tham chiếu phiếu, tồn bằng tổng sổ', async () => {
    const [a, b] = [await createProduct(), await createProduct()]

    const { doc } = await save(
      content([
        { productId: a, quantity: 4000, unitPrice: 100 },
        { productId: b, quantity: 1500, unitPrice: 200 },
      ]),
    )

    const moves = await db.select().from(stockMovements).where(eq(stockMovements.refId, doc.id))
    expect(moves).toHaveLength(2)
    expect(moves.every((m) => m.refType === 'INVENTORY_DOC')).toBe(true)
    expect(await quantityOf(a, warehouseId)).toBe(await ledgerSum(a))
    expect(await quantityOf(b, warehouseId)).toBe(1500)
  })

  it('R8: số phiếu PN theo cửa hàng, tăng dần', async () => {
    const productId = await createProduct()

    const first = await save(content([{ productId, quantity: 1000, unitPrice: 1 }], { status: 'DRAFT' }))
    const second = await save(content([{ productId, quantity: 1000, unitPrice: 1 }], { status: 'DRAFT' }))

    const code = (await db.select().from(docCounters).where(eq(docCounters.storeId, storeId)))[0]
    expect(code?.lastNo).toBe(2)
    expect(first.doc.docNo).toMatch(/^PN-.+-000001$/)
    expect(second.doc.docNo).toMatch(/^PN-.+-000002$/)
  })

  it('R13: gửi lại cùng ID trả phiếu đã lưu, không cộng tồn lần hai', async () => {
    const productId = await createProduct()
    const id = newUuid()
    const input = content([{ productId, quantity: 5000, unitPrice: 100 }])

    const first = await save(input, admin, id)
    const second = await save(input, admin, id)

    expect(first.replayed).toBe(false)
    expect(second.replayed).toBe(true)
    expect(second.doc.id).toBe(first.doc.id)
    expect(await quantityOf(productId, warehouseId)).toBe(5000)
    expect((await db.select().from(docCounters).where(eq(docCounters.storeId, storeId)))[0]?.lastNo).toBe(1)
  })

  it('R13: gửi lại cùng ID nhưng đòi hoàn thành khi bản lưu còn nháp thì hoàn thành phiếu', async () => {
    const productId = await createProduct()
    const id = newUuid()
    const items = [{ productId, quantity: 5000, unitPrice: 100 }]
    await save(content(items, { status: 'DRAFT' }), admin, id)

    const { doc, replayed } = await save(content(items), admin, id)

    expect(replayed).toBe(false)
    expect(doc.status).toBe('DONE')
    expect(await quantityOf(productId, warehouseId)).toBe(5000)
  })

  it('giữ nguyên thứ tự dòng hàng như người dùng nhập', async () => {
    const productIds = [await createProduct(), await createProduct(), await createProduct()]

    const { doc } = await save(
      content(
        productIds.map((productId) => ({ productId, quantity: 1000, unitPrice: 1 })),
        { status: 'DRAFT' },
      ),
    )

    expect(doc.items.map((item) => item.productId)).toEqual(productIds)
  })

  it('R2: hàng không tồn tại thì cả batch hoàn tác (không phiếu, không số, không tồn)', async () => {
    const productId = await createProduct()
    const id = newUuid()

    await expect(
      save(
        content([
          { productId, quantity: 1000, unitPrice: 1 },
          { productId: newUuid(), quantity: 1000, unitPrice: 1 },
        ]),
        admin,
        id,
      ),
    ).rejects.toMatchObject({ code: 'NOT_FOUND' })

    expect(await db.select().from(inventoryDocs).where(eq(inventoryDocs.id, id))).toHaveLength(0)
    expect(await db.select().from(docCounters).where(eq(docCounters.storeId, storeId))).toHaveLength(0)
    expect(await quantityOf(productId, warehouseId)).toBeUndefined()
  })

  it('sửa nháp thay dòng hàng, rồi hoàn thành cùng lần lưu', async () => {
    const [a, b] = [await createProduct(), await createProduct()]
    const { doc } = await save(
      content([{ productId: a, quantity: 1000, unitPrice: 10 }], { status: 'DRAFT' }),
    )

    const updated = await updateImportDoc(
      deps,
      admin,
      doc.id,
      content([{ productId: b, quantity: 2000, unitPrice: 20 }], { note: 'đã đối chiếu' }),
    )

    expect(updated.status).toBe('DONE')
    expect(updated.note).toBe('đã đối chiếu')
    expect(updated.items).toMatchObject([
      { productId: b, quantity: 2000, unitPrice: 20, productName: 'Hàng thử', unit: 'cái' },
    ])
    expect(await quantityOf(a, warehouseId)).toBeUndefined()
    expect(await quantityOf(b, warehouseId)).toBe(2000)
  })

  it('R5: phiếu đã hoàn thành không sửa được và tồn không đổi', async () => {
    const productId = await createProduct()
    const { doc } = await save(content([{ productId, quantity: 1000, unitPrice: 10 }]))

    await expect(
      updateImportDoc(deps, admin, doc.id, content([{ productId, quantity: 9000, unitPrice: 10 }])),
    ).rejects.toMatchObject({ code: 'DOCUMENT_COMPLETED' })

    expect(await quantityOf(productId, warehouseId)).toBe(1000)
  })

  it('R5: trigger chặn sửa dòng hàng của phiếu đã hoàn thành ngay cả khi đi vòng service', async () => {
    const productId = await createProduct()
    const { doc } = await save(content([{ productId, quantity: 1000, unitPrice: 10 }]))

    await expect(
      env.DB.prepare('DELETE FROM inventory_doc_items WHERE doc_id = ?').bind(doc.id).run(),
    ).rejects.toThrow('DOCUMENT_COMPLETED')
    await expect(
      env.DB.prepare(`UPDATE inventory_docs SET note = 'sửa lén' WHERE id = ?`).bind(doc.id).run(),
    ).rejects.toThrow('DOCUMENT_COMPLETED')
  })

  it('R12: không có cửa hàng đang làm việc thì từ chối', async () => {
    const productId = await createProduct()

    await expect(
      save(content([{ productId, quantity: 1000, unitPrice: 1 }]), await actorFor(null)),
    ).rejects.toMatchObject({ code: 'FORBIDDEN' })
  })

  it('R12: phiếu của cửa hàng khác không đọc, không sửa được', async () => {
    const productId = await createProduct()
    const { doc } = await save(content([{ productId, quantity: 1000, unitPrice: 1 }], { status: 'DRAFT' }))
    const otherStore = await createStore({ code: `S${newUuid().slice(-8)}` })
    const outsider = await actorFor(otherStore)

    await expect(getImportDoc(deps, outsider, doc.id)).rejects.toMatchObject({ code: 'NOT_FOUND' })
    await expect(
      updateImportDoc(deps, outsider, doc.id, content([{ productId, quantity: 1000, unitPrice: 1 }])),
    ).rejects.toMatchObject({ code: 'NOT_FOUND' })
    expect((await listImportDocs(deps, outsider, ImportDocQuery.parse({}))).items).toEqual([])
  })

  it('R12: kho của cửa hàng khác bị từ chối; kho tổng thì được', async () => {
    const productId = await createProduct()
    const foreign = await createWarehouse({ storeId: await createStore({ code: `S${newUuid().slice(-8)}` }) })
    const central = await createWarehouse({ storeId: null })
    const items = [{ productId, quantity: 1000, unitPrice: 1 }]

    await expect(save(content(items, { warehouseId: foreign }))).rejects.toMatchObject({
      code: 'WAREHOUSE_NOT_ELIGIBLE',
    })
    await save(content(items, { warehouseId: central }))

    expect(await quantityOf(productId, central)).toBe(1000)
  })

  it('danh sách phân trang theo cửa hàng, lọc theo trạng thái', async () => {
    const productId = await createProduct()
    const items = [{ productId, quantity: 1000, unitPrice: 1 }]
    for (const status of ['DRAFT', 'DONE', 'DRAFT'] as const) await save(content(items, { status }))

    const first = await listImportDocs(deps, admin, ImportDocQuery.parse({ pageSize: 2 }))
    const rest = await listImportDocs(deps, admin, ImportDocQuery.parse({ pageSize: 2, page: 2 }))
    const drafts = await listImportDocs(deps, admin, ImportDocQuery.parse({ status: 'DRAFT' }))

    expect(first.items).toHaveLength(2)
    expect(first.total).toBe(3)
    expect(rest.items).toHaveLength(1)
    expect(drafts.total).toBe(2)
    expect(drafts.items.map((d) => d.status)).toEqual(['DRAFT', 'DRAFT'])
    expect(first.items[0]?.itemCount).toBe(1)
  })

  it('bất biến: tồn trong stock bằng tổng sổ sau chuỗi phiếu', async () => {
    const productId = await createProduct()
    for (const quantity of [1000, 2500, 400]) {
      await save(content([{ productId, quantity, unitPrice: 5 }]))
    }

    const rows = await db.select().from(stock).where(eq(stock.productId, productId))
    expect(rows[0]?.quantity).toBe(await ledgerSum(productId))
  })
})
