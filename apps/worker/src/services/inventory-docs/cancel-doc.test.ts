import { DomainError, ErrorCode, newUuid } from '@kimhuyhoang/shared'
import { eq } from 'drizzle-orm'
import { beforeEach, describe, expect, it } from 'vitest'
import { auditLogs } from '../../db/schema/documents'
import { products } from '../../db/schema/catalog'
import { inventoryDocs, stockMovements } from '../../db/schema/inventory'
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
import {
  cancelInventoryDoc,
  createExportDoc,
  createImportDoc,
  createTransferDoc,
  getExportDoc,
  getImportDoc,
  getTransferDoc,
} from './index'

const { deps } = testDeps()

let storeId: string
let warehouseId: string
let otherId: string
let admin: Actor

beforeEach(async () => {
  storeId = await createStore({ code: `S${newUuid().slice(-8)}` })
  warehouseId = await createWarehouse({ storeId })
  otherId = await createWarehouse({ storeId })
  const user = await createUser({ role: 'ADMIN' })
  admin = {
    userId: user.id,
    username: user.username,
    fullName: user.fullName,
    role: 'ADMIN',
    sessionId: '',
    currentStoreId: storeId,
  }
})

const expectCode = async (promise: Promise<unknown>, code: string) => {
  const error = await promise.then(
    () => undefined,
    (e: unknown) => e,
  )
  expect(error).toBeInstanceOf(DomainError)
  expect((error as DomainError).code).toBe(code)
}

const held = async (productId: string, wh: string) => (await quantityOf(productId, wh)) ?? 0

const importDoc = (productId: string, quantity: number) =>
  createImportDoc(deps, admin, {
    id: newUuid(),
    warehouseId,
    reason: 'PURCHASE',
    supplierName: '',
    note: '',
    status: 'DONE',
    items: [{ productId, quantity, unitPrice: 100 }],
  }).then((r) => r.doc)

describe('huỷ phiếu kho', () => {
  it('R5, R1: huỷ phiếu nhập đưa tồn về như trước, ghi bút toán đảo và audit có lý do', async () => {
    const productId = await createProduct()
    await changeStock(productId, warehouseId, 2000).run()
    const doc = await importDoc(productId, 5000)

    const cancelled = await cancelInventoryDoc(deps, admin, doc.id, { reason: 'Nhập nhầm' })

    expect(cancelled).toMatchObject({ id: doc.id, status: 'CANCELLED' })
    expect(await held(productId, warehouseId)).toBe(2000)
    const ledger = await db.select().from(stockMovements).where(eq(stockMovements.refId, doc.id))
    expect(ledger.map((m) => m.quantityChange).sort()).toEqual([-5000, 5000])
    const row = await db.select().from(inventoryDocs).where(eq(inventoryDocs.id, doc.id)).get()
    expect(row).toMatchObject({ status: 'CANCELLED', cancelledBy: admin.userId })
    expect(row?.cancelledAt).toBe(cancelled.cancelledAt)
    const audit = await db.select().from(auditLogs).where(eq(auditLogs.entityId, doc.id))
    expect(audit).toMatchObject([{ actorId: admin.userId, reason: 'Nhập nhầm', entity: 'inventory_doc' }])
  })

  it('R5, R6: huỷ phiếu nhập không tính lại giá vốn (giữ giá vốn sau lần nhập)', async () => {
    const productId = await createProduct({ costPrice: 100 })
    await changeStock(productId, warehouseId, 10_000).run()
    const doc = await importDoc(productId, 10_000) // đơn giá 100 → giá vốn bình quân vẫn 100
    await db.update(products).set({ costPrice: 777 }).where(eq(products.id, productId))

    await cancelInventoryDoc(deps, admin, doc.id, { reason: 'Nhập nhầm' })

    const row = await db.select().from(products).where(eq(products.id, productId)).get()
    expect(row?.costPrice).toBe(777)
  })

  it('R3, R5: huỷ phiếu nhập bị chặn khi làm tồn âm; không đổi gì', async () => {
    const productId = await createProduct()
    const doc = await importDoc(productId, 5000)
    await changeStock(productId, warehouseId, -3000).run()

    await expectCode(cancelInventoryDoc(deps, admin, doc.id, { reason: 'x' }), ErrorCode.InsufficientStock)

    expect(await held(productId, warehouseId)).toBe(2000)
    const row = await db.select().from(inventoryDocs).where(eq(inventoryDocs.id, doc.id)).get()
    expect(row?.status).toBe('DONE')
    expect(await db.select().from(auditLogs).where(eq(auditLogs.entityId, doc.id))).toHaveLength(0)
  })

  it('R5: đọc phiếu nhập đã huỷ trả người huỷ, thời điểm, lý do; phiếu chưa huỷ thì null', async () => {
    const productId = await createProduct()
    const doc = await importDoc(productId, 1000)
    expect(doc.cancellation).toBeNull()

    const { cancelledAt } = await cancelInventoryDoc(deps, admin, doc.id, { reason: 'Nhập nhầm' })

    expect((await getImportDoc(deps, admin, doc.id)).cancellation).toEqual({
      cancelledByName: admin.fullName,
      cancelledAt,
      reason: 'Nhập nhầm',
    })
  })

  it('R5: đọc phiếu xuất và phiếu chuyển đã huỷ cũng có thông tin huỷ của đúng phiếu đó', async () => {
    const productId = await createProduct()
    await changeStock(productId, warehouseId, 5000).run()
    const items = [{ productId, quantity: 1000 }]
    const exported = await createExportDoc(deps, admin, {
      id: newUuid(),
      warehouseId,
      reason: 'DISPOSAL',
      note: '',
      items,
    })
    const transferred = await createTransferDoc(deps, admin, {
      id: newUuid(),
      warehouseId,
      toWarehouseId: otherId,
      note: '',
      items,
    })
    expect(exported.doc.cancellation).toBeNull()
    expect(transferred.doc.cancellation).toBeNull()

    await cancelInventoryDoc(deps, admin, exported.doc.id, { reason: 'Xuất nhầm' })
    await cancelInventoryDoc(deps, admin, transferred.doc.id, { reason: 'Chuyển nhầm' })

    expect((await getExportDoc(deps, admin, exported.doc.id)).cancellation).toMatchObject({
      cancelledByName: admin.fullName,
      reason: 'Xuất nhầm',
    })
    expect((await getTransferDoc(deps, admin, transferred.doc.id)).cancellation).toMatchObject({
      cancelledByName: admin.fullName,
      reason: 'Chuyển nhầm',
    })
  })

  it('R5, R1: huỷ phiếu xuất hoàn lại tồn', async () => {
    const productId = await createProduct()
    await changeStock(productId, warehouseId, 5000).run()
    const { doc } = await createExportDoc(deps, admin, {
      id: newUuid(),
      warehouseId,
      reason: 'DISPOSAL',
      note: '',
      items: [{ productId, quantity: 2000 }],
    })

    await cancelInventoryDoc(deps, admin, doc.id, { reason: 'Xuất nhầm' })

    expect(await held(productId, warehouseId)).toBe(5000)
  })

  it('R5, R7: huỷ phiếu chuyển trả hàng về kho nguồn; kho đích thiếu tồn thì chặn', async () => {
    const productId = await createProduct()
    await changeStock(productId, warehouseId, 5000).run()
    const { doc } = await createTransferDoc(deps, admin, {
      id: newUuid(),
      warehouseId,
      toWarehouseId: otherId,
      note: '',
      items: [{ productId, quantity: 3000 }],
    })
    await changeStock(productId, otherId, -1000).run()
    await expectCode(cancelInventoryDoc(deps, admin, doc.id, { reason: 'x' }), ErrorCode.InsufficientStock)

    await changeStock(productId, otherId, 1000).run()
    await cancelInventoryDoc(deps, admin, doc.id, { reason: 'Chuyển nhầm' })

    expect(await held(productId, warehouseId)).toBe(5000)
    expect(await held(productId, otherId)).toBe(0)
  })

  it('R5: huỷ lần hai bị từ chối và không đảo tồn lần nữa', async () => {
    const productId = await createProduct()
    const doc = await importDoc(productId, 5000)
    await cancelInventoryDoc(deps, admin, doc.id, { reason: 'a' })

    await expectCode(cancelInventoryDoc(deps, admin, doc.id, { reason: 'b' }), ErrorCode.DocumentCompleted)

    expect(await held(productId, warehouseId)).toBe(0)
  })

  it('R5, R4: hai request huỷ cùng lúc chỉ một cái thành công, tồn chỉ đảo một lần', async () => {
    const productId = await createProduct()
    await changeStock(productId, warehouseId, 1000).run()
    const doc = await importDoc(productId, 5000)

    const results = await Promise.allSettled([
      cancelInventoryDoc(deps, admin, doc.id, { reason: 'a' }),
      cancelInventoryDoc(deps, admin, doc.id, { reason: 'b' }),
    ])

    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1)
    const failure = results.find((r) => r.status === 'rejected')
    expect((failure?.reason as DomainError).code).toBe(ErrorCode.DocumentCompleted)
    expect(await held(productId, warehouseId)).toBe(1000)
  })

  it('R5: phiếu nháp không huỷ được', async () => {
    const productId = await createProduct()
    const { doc } = await createImportDoc(deps, admin, {
      id: newUuid(),
      warehouseId,
      reason: 'PURCHASE',
      supplierName: '',
      note: '',
      status: 'DRAFT',
      items: [{ productId, quantity: 1000, unitPrice: 1 }],
    })

    await expectCode(cancelInventoryDoc(deps, admin, doc.id, { reason: 'x' }), ErrorCode.ValidationError)
  })

  it('R12: phiếu của cửa hàng khác hoặc không có thì NOT_FOUND', async () => {
    const productId = await createProduct()
    const doc = await importDoc(productId, 1000)
    const otherStore = await createStore({ code: `S${newUuid().slice(-8)}` })

    await expectCode(
      cancelInventoryDoc(deps, { ...admin, currentStoreId: otherStore }, doc.id, { reason: 'x' }),
      ErrorCode.NotFound,
    )
    await expectCode(cancelInventoryDoc(deps, admin, newUuid(), { reason: 'x' }), ErrorCode.NotFound)
  })
})
