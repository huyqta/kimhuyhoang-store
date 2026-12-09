import { DomainError, ErrorCode, newUuid } from '@kimhuyhoang/shared'
import { beforeEach, describe, expect, it } from 'vitest'
import { createProduct, createStore, createWarehouse, quantityOf } from '../../../test/factories/catalog'
import { createUser, testDeps } from '../../../test/factories/users'
import type { Actor } from '../deps'
import { cancelInventoryDoc, createExportDoc, createImportDoc, createTransferDoc } from '../inventory-docs'
import { getStockCard, listStockDocs } from './index'

const { deps, clock } = testDeps()
const HOUR = 3_600_000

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

const importDoc = (productId: string, quantity: number, status: 'DONE' | 'DRAFT' = 'DONE') =>
  createImportDoc(deps, admin, {
    id: newUuid(),
    warehouseId,
    reason: 'PURCHASE',
    supplierName: '',
    note: '',
    status,
    items: [{ productId, quantity, unitPrice: 100 }],
  }).then((r) => r.doc)

const exportDoc = (productId: string, quantity: number) =>
  createExportDoc(deps, admin, {
    id: newUuid(),
    warehouseId,
    reason: 'DISPOSAL',
    note: '',
    items: [{ productId, quantity }],
  }).then((r) => r.doc)

const transferDoc = (productId: string, quantity: number) =>
  createTransferDoc(deps, admin, {
    id: newUuid(),
    warehouseId,
    toWarehouseId: otherId,
    note: '',
    items: [{ productId, quantity }],
  }).then((r) => r.doc)

describe('lịch sử phiếu kho', () => {
  it('R12: chỉ thấy phiếu của cửa hàng đang làm việc, mọi loại, mới nhất trước', async () => {
    const productId = await createProduct()
    clock.now += HOUR
    const first = await importDoc(productId, 5000)
    clock.now += HOUR
    const second = await exportDoc(productId, 1000)
    clock.now += HOUR
    const third = await transferDoc(productId, 1000)
    const elsewhere = await createStore({ code: `S${newUuid().slice(-8)}` })

    const page = await listStockDocs(deps, admin, { limit: 50 })
    const none = await listStockDocs(deps, { ...admin, currentStoreId: elsewhere }, { limit: 50 })

    expect(page.items.map((doc) => doc.id)).toEqual([third.id, second.id, first.id])
    expect(page.items.map((doc) => doc.type)).toEqual(['TRANSFER', 'EXPORT', 'IMPORT'])
    expect(page.items[0]).toMatchObject({ toWarehouseId: otherId, reason: null, itemCount: 1 })
    expect(page.items[2]).toMatchObject({ reason: 'PURCHASE', toWarehouseId: null })
    expect(page.nextCursor).toBeNull()
    expect(none.items).toEqual([])
  })

  it('R5: lọc theo loại và trạng thái; phiếu nháp và phiếu đã huỷ vẫn xem được', async () => {
    const productId = await createProduct()
    const done = await importDoc(productId, 5000)
    const draft = await importDoc(productId, 1000, 'DRAFT')
    const cancelled = await importDoc(productId, 2000)
    await cancelInventoryDoc(deps, admin, cancelled.id, { reason: 'Nhập nhầm' })
    await exportDoc(productId, 1000)

    const imports = await listStockDocs(deps, admin, { limit: 50, type: 'IMPORT' })
    const drafts = await listStockDocs(deps, admin, { limit: 50, status: 'DRAFT' })
    const cancels = await listStockDocs(deps, admin, { limit: 50, status: 'CANCELLED' })

    expect(imports.items.map((doc) => doc.id).sort()).toEqual([done.id, draft.id, cancelled.id].sort())
    expect(drafts.items.map((doc) => doc.id)).toEqual([draft.id])
    expect(cancels.items.map((doc) => doc.id)).toEqual([cancelled.id])
  })

  it('R12: lọc theo kho khớp cả kho đích của phiếu chuyển', async () => {
    const productId = await createProduct()
    const imported = await importDoc(productId, 5000)
    const moved = await transferDoc(productId, 1000)

    const source = await listStockDocs(deps, admin, { limit: 50, warehouseId })
    const target = await listStockDocs(deps, admin, { limit: 50, warehouseId: otherId })

    expect(source.items.map((doc) => doc.id).sort()).toEqual([imported.id, moved.id].sort())
    expect(target.items.map((doc) => doc.id)).toEqual([moved.id])
  })

  it('lọc theo ngày tính theo giờ Việt Nam, gồm cả hai đầu', async () => {
    const productId = await createProduct()
    // 2027-01-15 00:30 giờ VN = 2027-01-14 17:30 UTC
    clock.now = Date.parse('2027-01-14T17:30:00Z')
    const early = await importDoc(productId, 1000)
    // 2027-01-15 23:30 giờ VN
    clock.now = Date.parse('2027-01-15T16:30:00Z')
    const late = await importDoc(productId, 1000)
    // 2027-01-16 00:10 giờ VN
    clock.now = Date.parse('2027-01-15T17:10:00Z')
    const next = await importDoc(productId, 1000)

    const day = await listStockDocs(deps, admin, { limit: 50, from: '2027-01-15', to: '2027-01-15' })
    const fromOnly = await listStockDocs(deps, admin, { limit: 50, from: '2027-01-16' })
    const toOnly = await listStockDocs(deps, admin, { limit: 50, to: '2027-01-15' })

    expect(day.items.map((doc) => doc.id).sort()).toEqual([early.id, late.id].sort())
    expect(fromOnly.items.map((doc) => doc.id)).toEqual([next.id])
    expect(toOnly.items.map((doc) => doc.id).sort()).toEqual([early.id, late.id].sort())
  })

  it('phân trang bằng cursor không sót, không trùng dòng', async () => {
    const productId = await createProduct()
    const ids: string[] = []
    for (let i = 0; i < 5; i += 1) {
      ids.unshift((await importDoc(productId, 1000)).id)
    }

    const first = await listStockDocs(deps, admin, { limit: 2 })
    const second = await listStockDocs(deps, admin, { limit: 2, cursor: first.nextCursor ?? '' })
    const third = await listStockDocs(deps, admin, { limit: 2, cursor: second.nextCursor ?? '' })

    expect(first.nextCursor).not.toBeNull()
    expect(third.nextCursor).toBeNull()
    expect([...first.items, ...second.items, ...third.items].map((doc) => doc.id)).toEqual(ids)
  })

  it('R12: chưa chọn cửa hàng thì bị từ chối', async () => {
    await expectCode(
      listStockDocs(deps, { ...admin, currentStoreId: null }, { limit: 50 }),
      ErrorCode.Forbidden,
    )
  })
})

describe('thẻ kho', () => {
  it('R1: từng dòng có chứng từ, số vào/ra và tồn sau; dòng mới nhất bằng tồn hiện tại', async () => {
    const productId = await createProduct()
    clock.now += HOUR
    const imported = await importDoc(productId, 5000)
    clock.now += HOUR
    const exported = await exportDoc(productId, 2000)
    clock.now += HOUR
    const moved = await transferDoc(productId, 1000)

    const card = await getStockCard(deps, admin, { limit: 50, productId, warehouseId })

    expect(
      card.items.map((line) => [line.docNo, line.docType, line.quantityChange, line.quantityAfter]),
    ).toEqual([
      [moved.docNo, 'TRANSFER', -1000, 2000],
      [exported.docNo, 'EXPORT', -2000, 3000],
      [imported.docNo, 'IMPORT', 5000, 5000],
    ])
    expect(card.items.every((line) => line.refType === 'INVENTORY_DOC' && !line.isReversal)).toBe(true)
    expect(card.currentQuantity).toBe(2000)
    expect(card.items[0]?.quantityAfter).toBe(await quantityOf(productId, warehouseId))
    const target = await getStockCard(deps, admin, { limit: 50, productId, warehouseId: otherId })
    expect(target.items.map((line) => [line.quantityChange, line.quantityAfter])).toEqual([[1000, 1000]])
    expect(target.currentQuantity).toBe(1000)
  })

  it('R5: huỷ phiếu thêm dòng bút toán đảo, đánh dấu isReversal, thẻ kho vẫn khớp tồn', async () => {
    const productId = await createProduct()
    clock.now += HOUR
    const imported = await importDoc(productId, 5000)
    clock.now += HOUR
    await cancelInventoryDoc(deps, admin, imported.id, { reason: 'Nhập nhầm' })

    const card = await getStockCard(deps, admin, { limit: 50, productId, warehouseId })

    expect(card.items.map((line) => [line.quantityChange, line.quantityAfter, line.isReversal])).toEqual([
      [-5000, 0, true],
      [5000, 5000, false],
    ])
    expect(card.items.every((line) => line.docNo === imported.docNo)).toBe(true)
    expect(card.currentQuantity).toBe(0)
  })

  it('R1, R5: phiếu và bút toán đảo cùng một mili giây vẫn đúng thứ tự ghi sổ', async () => {
    const productId = await createProduct()
    const imported = await importDoc(productId, 5000)
    await cancelInventoryDoc(deps, admin, imported.id, { reason: 'Nhập nhầm' })

    const first = await getStockCard(deps, admin, { limit: 1, productId, warehouseId })
    const rest = await getStockCard(deps, admin, {
      limit: 1,
      productId,
      warehouseId,
      cursor: first.nextCursor ?? '',
    })

    expect([...first.items, ...rest.items].map((line) => [line.quantityAfter, line.isReversal])).toEqual([
      [0, true],
      [5000, false],
    ])
    expect(rest.nextCursor).toBeNull()
  })

  it('lọc theo ngày và phân trang; tồn hiện tại không phụ thuộc bộ lọc', async () => {
    const productId = await createProduct()
    clock.now = Date.parse('2027-02-01T03:00:00Z')
    await importDoc(productId, 1000)
    clock.now = Date.parse('2027-02-02T03:00:00Z')
    const second = await importDoc(productId, 2000)
    clock.now = Date.parse('2027-02-03T03:00:00Z')
    const third = await importDoc(productId, 3000)

    const ranged = await getStockCard(deps, admin, {
      limit: 50,
      productId,
      warehouseId,
      from: '2027-02-02',
      to: '2027-02-03',
    })
    const paged = await getStockCard(deps, admin, { limit: 1, productId, warehouseId })
    const rest = await getStockCard(deps, admin, {
      limit: 5,
      productId,
      warehouseId,
      cursor: paged.nextCursor ?? '',
    })

    expect(ranged.items.map((line) => line.docNo)).toEqual([third.docNo, second.docNo])
    expect(ranged.currentQuantity).toBe(6000)
    expect(paged.items).toHaveLength(1)
    expect(rest.items).toHaveLength(2)
    expect(rest.nextCursor).toBeNull()
  })

  it('hàng chưa có biến động: thẻ kho rỗng, tồn hiện tại 0', async () => {
    const productId = await createProduct()

    const card = await getStockCard(deps, admin, { limit: 50, productId, warehouseId })

    expect(card).toEqual({ items: [], nextCursor: null, currentQuantity: 0 })
  })

  it('R12: kho của cửa hàng khác thì NOT_FOUND; kho tổng thì xem được', async () => {
    const productId = await createProduct()
    const foreign = await createWarehouse({ storeId: await createStore({ code: `S${newUuid().slice(-8)}` }) })
    const shared = await createWarehouse({ storeId: null })

    await expectCode(
      getStockCard(deps, admin, { limit: 50, productId, warehouseId: foreign }),
      ErrorCode.NotFound,
    )
    await expectCode(
      getStockCard(deps, admin, { limit: 50, productId, warehouseId: newUuid() }),
      ErrorCode.NotFound,
    )
    expect((await getStockCard(deps, admin, { limit: 50, productId, warehouseId: shared })).items).toEqual([])
  })

  it('R12: kho tổng không lộ số phiếu của cửa hàng khác', async () => {
    const productId = await createProduct()
    const shared = await createWarehouse({ storeId: null })
    const elsewhere = await createStore({ code: `S${newUuid().slice(-8)}` })
    const otherAdmin = { ...admin, currentStoreId: elsewhere }
    await createImportDoc(deps, otherAdmin, {
      id: newUuid(),
      warehouseId: shared,
      reason: 'PURCHASE',
      supplierName: '',
      note: '',
      status: 'DONE',
      items: [{ productId, quantity: 1000, unitPrice: 1 }],
    })

    const card = await getStockCard(deps, admin, { limit: 50, productId, warehouseId: shared })

    expect(card.items).toMatchObject([{ docNo: null, docType: null, quantityAfter: 1000 }])
  })
})
