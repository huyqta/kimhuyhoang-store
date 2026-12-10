import {
  type CreateExportDocInput,
  DomainError,
  ErrorCode,
  ExportDocQuery,
  ImportDocQuery,
  newUuid,
} from '@kimhuyhoang/shared'
import { eq, sql } from 'drizzle-orm'
import { beforeEach, describe, expect, it } from 'vitest'
import { docCounters } from '../../db/schema/documents'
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
import { createExportDoc, createImportDoc, getExportDoc, listExportDocs, listImportDocs } from './index'

const { deps } = testDeps()

let storeId: string
let storeCode: string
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
  storeCode = `S${newUuid().slice(-8)}`
  storeId = await createStore({ code: storeCode })
  warehouseId = await createWarehouse({ storeId })
  admin = await actorFor(storeId)
})

const withStock = async (quantity: number) => {
  const productId = await createProduct()
  await changeStock(productId, warehouseId, quantity).run()
  return productId
}

const content = (
  items: { productId: string; quantity: number }[],
  overrides: Partial<CreateExportDocInput> = {},
): CreateExportDocInput => ({
  id: newUuid(),
  warehouseId,
  reason: 'DISPOSAL',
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

describe('phiếu xuất', () => {
  it('F4, R1: xuất hợp lệ trừ đúng tồn và ghi sổ kho kèm tham chiếu phiếu', async () => {
    const productId = await withStock(10_000)

    const { doc, replayed } = await createExportDoc(deps, admin, content([{ productId, quantity: 4000 }]))

    expect(replayed).toBe(false)
    expect(doc).toMatchObject({ status: 'DONE', reason: 'DISPOSAL', items: [{ productId, quantity: 4000 }] })
    expect(await quantityOf(productId, warehouseId)).toBe(6000)
    const ledger = await db.select().from(stockMovements).where(eq(stockMovements.refId, doc.id))
    expect(ledger).toMatchObject([
      { productId, warehouseId, quantityChange: -4000, quantityAfter: 6000, refType: 'INVENTORY_DOC' },
    ])
  })

  it('R3: xuất vượt tồn bị chặn INSUFFICIENT_STOCK, không phiếu, không số, không đổi tồn', async () => {
    const productId = await withStock(3000)
    const input = content([{ productId, quantity: 3001 }])

    await expectCode(createExportDoc(deps, admin, input), ErrorCode.InsufficientStock)

    expect(await quantityOf(productId, warehouseId)).toBe(3000)
    expect(await db.select().from(inventoryDocs).where(eq(inventoryDocs.id, input.id))).toEqual([])
    expect(await db.select().from(docCounters).where(eq(docCounters.storeId, storeId))).toEqual([])
  })

  it('R3, R2: một dòng vượt tồn làm hỏng cả phiếu, dòng hợp lệ cũng không bị trừ', async () => {
    const enough = await withStock(5000)
    const short = await withStock(1000)

    await expectCode(
      createExportDoc(
        deps,
        admin,
        content([
          { productId: enough, quantity: 2000 },
          { productId: short, quantity: 2000 },
        ]),
      ),
      ErrorCode.InsufficientStock,
    )

    expect(await quantityOf(enough, warehouseId)).toBe(5000)
  })

  it('R3: hàng chưa có dòng tồn cũng bị chặn', async () => {
    const productId = await createProduct()

    await expectCode(
      createExportDoc(deps, admin, content([{ productId, quantity: 1000 }])),
      ErrorCode.InsufficientStock,
    )
  })

  it('R3: kho bật cho phép tồn âm thì xuất vượt được', async () => {
    const productId = await withStock(1000)
    await db.update(warehouses).set({ allowNegativeStock: true }).where(eq(warehouses.id, warehouseId))

    await createExportDoc(deps, admin, content([{ productId, quantity: 3000 }]))

    expect(await quantityOf(productId, warehouseId)).toBe(-2000)
  })

  it('R3: xuất đúng bằng tồn thì được, tồn về 0', async () => {
    const productId = await withStock(2500)

    await createExportDoc(deps, admin, content([{ productId, quantity: 2500 }]))

    expect(await quantityOf(productId, warehouseId)).toBe(0)
  })

  it('R8: số phiếu PX theo cửa hàng, tăng dần, tách khỏi phiếu nhập', async () => {
    const productId = await withStock(10_000)

    const first = await createExportDoc(deps, admin, content([{ productId, quantity: 1000 }]))
    const second = await createExportDoc(deps, admin, content([{ productId, quantity: 1000 }]))

    expect(first.doc.docNo).toBe(`PX-${storeCode}-000001`)
    expect(second.doc.docNo).toBe(`PX-${storeCode}-000002`)
  })

  it('R13: gửi lại cùng ID trả phiếu đã lưu, không trừ tồn lần hai', async () => {
    const productId = await withStock(10_000)
    const input = content([{ productId, quantity: 4000 }])

    const first = await createExportDoc(deps, admin, input)
    const again = await createExportDoc(deps, admin, input)

    expect(again.replayed).toBe(true)
    expect(again.doc).toEqual(first.doc)
    expect(await quantityOf(productId, warehouseId)).toBe(6000)
  })

  it('R13: ID đã dùng cho phiếu của cửa hàng khác thì không lộ phiếu đó', async () => {
    const productId = await withStock(10_000)
    const input = content([{ productId, quantity: 1000 }])
    await createExportDoc(deps, admin, input)
    const otherStore = await createStore({ code: `S${newUuid().slice(-8)}` })
    const otherWarehouse = await createWarehouse({ storeId: otherStore })

    await expect(
      createExportDoc(deps, await actorFor(otherStore), { ...input, warehouseId: otherWarehouse }),
    ).rejects.toThrow()
  })

  it('R2: hàng không tồn tại thì cả batch hoàn tác', async () => {
    const productId = await withStock(5000)
    const input = content([
      { productId, quantity: 1000 },
      { productId: newUuid(), quantity: 1000 },
    ])

    await expectCode(createExportDoc(deps, admin, input), ErrorCode.NotFound)

    expect(await quantityOf(productId, warehouseId)).toBe(5000)
    expect(await db.select().from(inventoryDocs).where(eq(inventoryDocs.id, input.id))).toEqual([])
  })

  it('R5: phiếu xuất đã hoàn thành, trigger chặn sửa trạng thái ngược về nháp', async () => {
    const productId = await withStock(5000)
    const { doc } = await createExportDoc(deps, admin, content([{ productId, quantity: 1000 }]))

    await expect(
      db.update(inventoryDocs).set({ status: 'DRAFT' }).where(eq(inventoryDocs.id, doc.id)),
    ).rejects.toThrow()
  })

  it('R12: không có cửa hàng đang làm việc thì từ chối', async () => {
    const productId = await withStock(5000)

    await expectCode(
      createExportDoc(deps, await actorFor(null), content([{ productId, quantity: 1000 }])),
      ErrorCode.Forbidden,
    )
  })

  it('R12: kho của cửa hàng khác bị từ chối', async () => {
    const productId = await withStock(5000)
    const foreign = await createWarehouse({ storeId: await createStore({ code: `S${newUuid().slice(-8)}` }) })

    await expectCode(
      createExportDoc(deps, admin, content([{ productId, quantity: 1000 }], { warehouseId: foreign })),
      ErrorCode.WarehouseNotEligible,
    )
  })

  it('R12: phiếu của cửa hàng khác không đọc được; phiếu nhập không lẫn vào danh sách xuất', async () => {
    const productId = await withStock(5000)
    const { doc } = await createExportDoc(deps, admin, content([{ productId, quantity: 1000 }]))
    await createImportDoc(deps, admin, {
      id: newUuid(),
      warehouseId,
      reason: 'PURCHASE',
      supplierName: '',
      note: '',
      status: 'DONE',
      items: [{ productId, quantity: 1000, unitPrice: 100 }],
    })
    const other = await actorFor(await createStore({ code: `S${newUuid().slice(-8)}` }))

    await expectCode(getExportDoc(deps, other, doc.id), ErrorCode.NotFound)
    expect((await listExportDocs(deps, admin, ExportDocQuery.parse({}))).items.map((d) => d.id)).toEqual([
      doc.id,
    ])
    expect((await listImportDocs(deps, admin, ImportDocQuery.parse({}))).items).toHaveLength(1)
  })

  it('bất biến: tồn trong stock bằng tổng sổ kho sau chuỗi phiếu xuất', async () => {
    const productId = await withStock(10_000)
    await db.insert(stockMovements).values({
      id: newUuid(),
      productId,
      warehouseId,
      quantityChange: 10_000,
      quantityAfter: 10_000,
      refType: 'INVENTORY_DOC',
      refId: 'seed',
      createdBy: admin.userId,
      createdAt: 0,
    })

    await createExportDoc(deps, admin, content([{ productId, quantity: 3000 }]))
    await createExportDoc(deps, admin, content([{ productId, quantity: 2000 }]))

    const [row] = await db
      .select({ total: sql<number>`SUM(${stockMovements.quantityChange})` })
      .from(stockMovements)
      .where(eq(stockMovements.productId, productId))
    expect(row?.total).toBe(await quantityOf(productId, warehouseId))
    expect((await db.select().from(stock).where(eq(stock.productId, productId)))[0]?.quantity).toBe(5000)
  })
})
