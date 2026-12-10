import {
  type CreateTransferDocInput,
  DomainError,
  ErrorCode,
  ExportDocQuery,
  newUuid,
  TransferDocQuery,
} from '@kimhuyhoang/shared'
import { eq, sql } from 'drizzle-orm'
import { beforeEach, describe, expect, it } from 'vitest'
import { inventoryDocs, stockMovements } from '../../db/schema/inventory'
import { stock } from '../../db/schema/stock'
import { warehouses } from '../../db/schema/stores'
import {
  changeStock,
  createProduct,
  createStore,
  createWarehouse,
  db,
  quantityOf,
} from '../../../test/factories/catalog'
import { createUser, testDeps } from '../../../test/factories/users'
import type { Actor } from '../deps'
import { createExportDoc, createTransferDoc, getTransferDoc, listExportDocs, listTransferDocs } from './index'

const { deps } = testDeps()

let storeId: string
let storeCode: string
let fromId: string
let toId: string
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
  storeCode = `S${newUuid().slice(-8)}`
  storeId = await createStore({ code: storeCode })
  fromId = await createWarehouse({ storeId })
  toId = await createWarehouse({ storeId })
  admin = await actorFor(storeId)
})

const withStock = async (quantity: number, warehouseId = fromId) => {
  const productId = await createProduct()
  await changeStock(productId, warehouseId, quantity).run()
  return productId
}

const content = (
  items: { productId: string; quantity: number }[],
  overrides: Partial<CreateTransferDocInput> = {},
): CreateTransferDocInput => ({
  id: newUuid(),
  warehouseId: fromId,
  toWarehouseId: toId,
  note: '',
  items,
  ...overrides,
})

const expectCode = async (promise: Promise<unknown>, code: string) => {
  const error = await promise.then(
    () => undefined,
    (e: unknown) => e,
  )
  expect(error).toBeInstanceOf(DomainError)
  expect((error as DomainError).code).toBe(code)
}

/** Hàng chưa từng vào kho thì chưa có dòng `stock`: coi như 0. */
const held = async (productId: string, warehouseId: string) => (await quantityOf(productId, warehouseId)) ?? 0

const totalAcross = async (productId: string) => {
  const [row] = await db
    .select({ total: sql<number>`COALESCE(SUM(${stock.quantity}), 0)` })
    .from(stock)
    .where(eq(stock.productId, productId))
  return row?.total ?? 0
}

describe('phiếu chuyển kho', () => {
  it('R7, R1: trừ kho nguồn, cộng kho đích, tổng tồn không đổi, sổ kho hai dòng', async () => {
    const productId = await withStock(10_000)

    const { doc, replayed } = await createTransferDoc(deps, admin, content([{ productId, quantity: 4000 }]))

    expect(replayed).toBe(false)
    expect(doc).toMatchObject({
      status: 'DONE',
      warehouseId: fromId,
      toWarehouseId: toId,
      items: [{ productId, quantity: 4000 }],
    })
    expect(await held(productId, fromId)).toBe(6000)
    expect(await held(productId, toId)).toBe(4000)
    expect(await totalAcross(productId)).toBe(10_000)
    const ledger = await db.select().from(stockMovements).where(eq(stockMovements.refId, doc.id))
    expect(ledger).toHaveLength(2)
    expect(ledger).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ warehouseId: fromId, quantityChange: -4000, quantityAfter: 6000 }),
        expect.objectContaining({ warehouseId: toId, quantityChange: 4000, quantityAfter: 4000 }),
      ]),
    )
    expect(ledger.every((row) => row.refType === 'INVENTORY_DOC')).toBe(true)
  })

  it('R7: chuyển nhiều hàng, kho đích đã có tồn thì cộng dồn', async () => {
    const a = await withStock(5000)
    const b = await withStock(3000)
    await changeStock(a, toId, 1000).run()

    await createTransferDoc(
      deps,
      admin,
      content([
        { productId: a, quantity: 2000 },
        { productId: b, quantity: 3000 },
      ]),
    )

    expect(await held(a, toId)).toBe(3000)
    expect(await held(a, fromId)).toBe(3000)
    expect(await held(b, fromId)).toBe(0)
    expect(await held(b, toId)).toBe(3000)
  })

  it('R7: chuyển giữa hai cửa hàng, kho đích của cửa hàng khác hoặc kho tổng', async () => {
    const productId = await withStock(6000)
    const otherStoreWarehouse = await createWarehouse({
      storeId: await createStore({ code: `S${newUuid().slice(-8)}` }),
    })
    const central = await createWarehouse({ storeId: null })

    await createTransferDoc(
      deps,
      admin,
      content([{ productId, quantity: 1000 }], { toWarehouseId: otherStoreWarehouse }),
    )
    await createTransferDoc(deps, admin, content([{ productId, quantity: 2000 }], { toWarehouseId: central }))

    expect(await held(productId, otherStoreWarehouse)).toBe(1000)
    expect(await held(productId, central)).toBe(2000)
    expect(await held(productId, fromId)).toBe(3000)
  })

  it('R7: không đổi giá vốn, đơn giá dòng phiếu luôn 0', async () => {
    const productId = await createProduct()
    await db.run(sql`UPDATE products SET cost_price = 777 WHERE id = ${productId}`)
    await changeStock(productId, fromId, 5000).run()

    const { doc } = await createTransferDoc(deps, admin, content([{ productId, quantity: 1000 }]))

    const [product] = await db.all<{ cost_price: number }>(
      sql`SELECT cost_price FROM products WHERE id = ${productId}`,
    )
    expect(product?.cost_price).toBe(777)
    const [row] = await db.all<{ type: string; unit_price: number }>(
      sql`SELECT d.type, i.unit_price FROM inventory_docs d JOIN inventory_doc_items i ON i.doc_id = d.id WHERE d.id = ${doc.id}`,
    )
    expect(row).toEqual({ type: 'TRANSFER', unit_price: 0 })
  })

  it('R3: chuyển vượt tồn kho nguồn bị chặn, không đổi tồn, không phiếu', async () => {
    const productId = await withStock(3000)
    const input = content([{ productId, quantity: 3001 }])

    await expectCode(createTransferDoc(deps, admin, input), ErrorCode.InsufficientStock)

    expect(await held(productId, fromId)).toBe(3000)
    expect(await held(productId, toId)).toBe(0)
    expect(await db.select().from(inventoryDocs).where(eq(inventoryDocs.id, input.id))).toEqual([])
  })

  it('R3, R2: một dòng vượt tồn làm hỏng cả phiếu, dòng hợp lệ không bị chuyển', async () => {
    const enough = await withStock(5000)
    const short = await withStock(1000)

    await expectCode(
      createTransferDoc(
        deps,
        admin,
        content([
          { productId: enough, quantity: 2000 },
          { productId: short, quantity: 2000 },
        ]),
      ),
      ErrorCode.InsufficientStock,
    )

    expect(await held(enough, fromId)).toBe(5000)
    expect(await held(enough, toId)).toBe(0)
  })

  it('R3: kho nguồn cho phép tồn âm thì chuyển vượt được, tổng tồn vẫn không đổi', async () => {
    const productId = await withStock(1000)
    await db.update(warehouses).set({ allowNegativeStock: true }).where(eq(warehouses.id, fromId))

    await createTransferDoc(deps, admin, content([{ productId, quantity: 3000 }]))

    expect(await held(productId, fromId)).toBe(-2000)
    expect(await held(productId, toId)).toBe(3000)
    expect(await totalAcross(productId)).toBe(1000)
  })

  it('R8: số phiếu CK theo cửa hàng nguồn, tăng dần, tách khỏi phiếu xuất', async () => {
    const productId = await withStock(10_000)

    const first = await createTransferDoc(deps, admin, content([{ productId, quantity: 1000 }]))
    const second = await createTransferDoc(deps, admin, content([{ productId, quantity: 1000 }]))
    const exported = await createExportDoc(deps, admin, {
      id: newUuid(),
      warehouseId: fromId,
      reason: 'DISPOSAL',
      note: '',
      items: [{ productId, quantity: 1000 }],
    })

    expect(first.doc.docNo).toBe(`CK-${storeCode}-000001`)
    expect(second.doc.docNo).toBe(`CK-${storeCode}-000002`)
    expect(exported.doc.docNo).toBe(`PX-${storeCode}-000001`)
  })

  it('R13: gửi lại cùng ID trả phiếu đã lưu, không chuyển lần hai', async () => {
    const productId = await withStock(10_000)
    const input = content([{ productId, quantity: 4000 }])

    const first = await createTransferDoc(deps, admin, input)
    const again = await createTransferDoc(deps, admin, input)

    expect(again.replayed).toBe(true)
    expect(again.doc).toEqual(first.doc)
    expect(await held(productId, fromId)).toBe(6000)
    expect(await held(productId, toId)).toBe(4000)
  })

  it('R2: hàng không tồn tại thì cả batch hoàn tác', async () => {
    const productId = await withStock(5000)
    const input = content([
      { productId, quantity: 1000 },
      { productId: newUuid(), quantity: 1000 },
    ])

    await expectCode(createTransferDoc(deps, admin, input), ErrorCode.NotFound)

    expect(await held(productId, fromId)).toBe(5000)
    expect(await held(productId, toId)).toBe(0)
    expect(await db.select().from(inventoryDocs).where(eq(inventoryDocs.id, input.id))).toEqual([])
  })

  it('R7: kho đích không tồn tại bị từ chối, tồn nguồn không đổi', async () => {
    const productId = await withStock(5000)

    await expectCode(
      createTransferDoc(deps, admin, content([{ productId, quantity: 1000 }], { toWarehouseId: newUuid() })),
      ErrorCode.WarehouseNotEligible,
    )

    expect(await held(productId, fromId)).toBe(5000)
  })

  it('R7: kho đích ngừng hoạt động bị từ chối', async () => {
    const productId = await withStock(5000)
    await db.update(warehouses).set({ isActive: false }).where(eq(warehouses.id, toId))

    await expectCode(
      createTransferDoc(deps, admin, content([{ productId, quantity: 1000 }])),
      ErrorCode.WarehouseNotEligible,
    )
  })

  it('R7: kho nguồn trùng kho đích bị từ chối', async () => {
    const productId = await withStock(5000)

    await expectCode(
      createTransferDoc(deps, admin, content([{ productId, quantity: 1000 }], { toWarehouseId: fromId })),
      ErrorCode.ValidationError,
    )
    expect(await held(productId, fromId)).toBe(5000)
  })

  it('R12: kho nguồn của cửa hàng khác bị từ chối', async () => {
    const foreign = await createWarehouse({ storeId: await createStore({ code: `S${newUuid().slice(-8)}` }) })
    const productId = await withStock(5000, foreign)

    await expectCode(
      createTransferDoc(deps, admin, content([{ productId, quantity: 1000 }], { warehouseId: foreign })),
      ErrorCode.WarehouseNotEligible,
    )
    expect(await held(productId, foreign)).toBe(5000)
  })

  it('R12: không có cửa hàng đang làm việc thì từ chối', async () => {
    const productId = await withStock(5000)

    await expectCode(
      createTransferDoc(deps, await actorFor(null), content([{ productId, quantity: 1000 }])),
      ErrorCode.Forbidden,
    )
  })

  it('R12: phiếu của cửa hàng khác không đọc được; phiếu xuất không lẫn vào danh sách chuyển', async () => {
    const productId = await withStock(5000)
    const { doc } = await createTransferDoc(deps, admin, content([{ productId, quantity: 1000 }]))
    const other = await actorFor(await createStore({ code: `S${newUuid().slice(-8)}` }))

    await expectCode(getTransferDoc(deps, other, doc.id), ErrorCode.NotFound)
    expect((await listTransferDocs(deps, admin, TransferDocQuery.parse({}))).items).toMatchObject([
      { id: doc.id, warehouseId: fromId, toWarehouseId: toId, itemCount: 1 },
    ])
    expect((await listExportDocs(deps, admin, ExportDocQuery.parse({}))).items).toEqual([])
  })

  it('R5: phiếu chuyển đã hoàn thành, trigger chặn sửa trạng thái ngược về nháp', async () => {
    const productId = await withStock(5000)
    const { doc } = await createTransferDoc(deps, admin, content([{ productId, quantity: 1000 }]))

    await expect(
      db.update(inventoryDocs).set({ status: 'DRAFT' }).where(eq(inventoryDocs.id, doc.id)),
    ).rejects.toThrow()
  })

  it('bất biến R1: tồn mỗi kho bằng tổng sổ kho sau chuỗi phiếu chuyển', async () => {
    const productId = await withStock(10_000)
    await db.insert(stockMovements).values({
      id: newUuid(),
      productId,
      warehouseId: fromId,
      quantityChange: 10_000,
      quantityAfter: 10_000,
      refType: 'INVENTORY_DOC',
      refId: 'seed',
      createdBy: admin.userId,
      createdAt: 0,
    })

    await createTransferDoc(deps, admin, content([{ productId, quantity: 3000 }]))
    await createTransferDoc(deps, admin, content([{ productId, quantity: 2000 }]))

    for (const warehouseId of [fromId, toId]) {
      const [row] = await db
        .select({ total: sql<number>`COALESCE(SUM(${stockMovements.quantityChange}), 0)` })
        .from(stockMovements)
        .where(eq(stockMovements.warehouseId, warehouseId))
      expect(row?.total).toBe(await held(productId, warehouseId))
    }
  })
})
