import { DomainError, ErrorCode, newUuid, StockDocQuery } from '@kimhuyhoang/shared'
import { beforeEach, describe, expect, it } from 'vitest'
import { createProduct, createStore, createWarehouse, quantityOf } from '../../../test/factories/catalog'
import { createUser, testDeps } from '../../../test/factories/users'
import type { Actor } from '../deps'
import { cancelInventoryDoc, createExportDoc, createImportDoc, createTransferDoc } from '../inventory-docs'
import { cancelInvoice, createInvoice, createSaleReturn } from '../sales'
import { getStockCard, listStockDocs } from './index'

const { deps, clock } = testDeps()
const HOUR = 3_600_000

let storeId: string
let warehouseId: string
let otherId: string
let admin: Actor

beforeEach(async () => {
  storeId = await createStore({ code: `S${newUuid().slice(-8)}` })
  warehouseId = await createWarehouse({ storeId, isDefaultForStore: true })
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

/** Query như route nhận: phần bỏ trống lấy mặc định của schema. */
const query = (input: Record<string, unknown> = {}) => StockDocQuery.parse(input)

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

    const page = await listStockDocs(deps, admin, query())
    const none = await listStockDocs(deps, { ...admin, currentStoreId: elsewhere }, query())

    expect(page.items.map((doc) => doc.id)).toEqual([third.id, second.id, first.id])
    expect(page.items.map((doc) => doc.type)).toEqual(['TRANSFER', 'EXPORT', 'IMPORT'])
    expect(page.items[0]).toMatchObject({ toWarehouseId: otherId, reason: null, itemCount: 1 })
    expect(page.items[2]).toMatchObject({ reason: 'PURCHASE', toWarehouseId: null })
    expect(page.total).toBe(3)
    expect(none).toMatchObject({ items: [], total: 0 })
  })

  it('R5: lọc theo loại và trạng thái; phiếu nháp và phiếu đã huỷ vẫn xem được', async () => {
    const productId = await createProduct()
    const done = await importDoc(productId, 5000)
    const draft = await importDoc(productId, 1000, 'DRAFT')
    const cancelled = await importDoc(productId, 2000)
    await cancelInventoryDoc(deps, admin, cancelled.id, { reason: 'Nhập nhầm' })
    await exportDoc(productId, 1000)

    const imports = await listStockDocs(deps, admin, query({ type: 'IMPORT' }))
    const drafts = await listStockDocs(deps, admin, query({ status: 'DRAFT' }))
    const cancels = await listStockDocs(deps, admin, query({ status: 'CANCELLED' }))

    expect(imports.items.map((doc) => doc.id).sort()).toEqual([done.id, draft.id, cancelled.id].sort())
    expect(drafts.items.map((doc) => doc.id)).toEqual([draft.id])
    expect(cancels.items.map((doc) => doc.id)).toEqual([cancelled.id])
  })

  it('R12: lọc theo kho khớp cả kho đích của phiếu chuyển', async () => {
    const productId = await createProduct()
    const imported = await importDoc(productId, 5000)
    const moved = await transferDoc(productId, 1000)

    const source = await listStockDocs(deps, admin, query({ warehouseId }))
    const target = await listStockDocs(deps, admin, query({ warehouseId: otherId }))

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

    const day = await listStockDocs(deps, admin, query({ from: '2027-01-15', to: '2027-01-15' }))
    const fromOnly = await listStockDocs(deps, admin, query({ from: '2027-01-16' }))
    const toOnly = await listStockDocs(deps, admin, query({ to: '2027-01-15' }))

    expect(day.items.map((doc) => doc.id).sort()).toEqual([early.id, late.id].sort())
    expect(fromOnly.items.map((doc) => doc.id)).toEqual([next.id])
    expect(toOnly.items.map((doc) => doc.id).sort()).toEqual([early.id, late.id].sort())
  })

  it('phân trang theo trang: tổng số đúng, trang cuối thiếu dòng, quá trang cuối thì rỗng', async () => {
    const productId = await createProduct()
    const ids: string[] = []
    for (let i = 0; i < 5; i += 1) {
      clock.now += HOUR
      ids.unshift((await importDoc(productId, 1000)).id)
    }

    const pages = await Promise.all(
      [1, 2, 3, 4].map((page) => listStockDocs(deps, admin, query({ page, pageSize: 2 }))),
    )

    expect(pages.map((page) => page.items.length)).toEqual([2, 2, 1, 0])
    expect(pages.map((page) => page.total)).toEqual([5, 5, 5, 5])
    expect(pages[1]).toMatchObject({ page: 2, pageSize: 2 })
    expect(pages.flatMap((page) => page.items.map((doc) => doc.id))).toEqual(ids)
  })

  it('tổng số tính theo bộ lọc, không theo trang', async () => {
    const productId = await createProduct()
    await importDoc(productId, 5000)
    await importDoc(productId, 1000, 'DRAFT')
    await importDoc(productId, 1000, 'DRAFT')
    await exportDoc(productId, 1000)

    const drafts = await listStockDocs(deps, admin, query({ status: 'DRAFT', pageSize: 1 }))
    const exports = await listStockDocs(deps, admin, query({ type: 'EXPORT' }))

    expect(drafts).toMatchObject({ total: 2 })
    expect(drafts.items).toHaveLength(1)
    expect(exports).toMatchObject({ total: 1 })
  })

  it('sắp theo ngày hoặc số phiếu, cả hai chiều', async () => {
    const productId = await createProduct()
    clock.now += HOUR
    const first = await importDoc(productId, 5000)
    clock.now += HOUR
    const second = await exportDoc(productId, 1000)
    clock.now += HOUR
    const third = await importDoc(productId, 1000)
    const numbers = [first, second, third].map((doc) => doc.docNo).sort()

    const oldest = await listStockDocs(deps, admin, query({ order: 'asc' }))
    const byNumber = await listStockDocs(deps, admin, query({ sort: 'docNo', order: 'asc' }))
    const byNumberDown = await listStockDocs(deps, admin, query({ sort: 'docNo' }))

    expect(oldest.items.map((doc) => doc.id)).toEqual([first.id, second.id, third.id])
    expect(byNumber.items.map((doc) => doc.docNo)).toEqual(numbers)
    expect(byNumberDown.items.map((doc) => doc.docNo)).toEqual([...numbers].reverse())
  })

  it('R12: chưa chọn cửa hàng thì bị từ chối', async () => {
    await expectCode(listStockDocs(deps, { ...admin, currentStoreId: null }, query()), ErrorCode.Forbidden)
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

  it('R1, R5: dòng bán, trả hàng và bút toán đảo đều có số chứng từ', async () => {
    const productId = await createProduct()
    await importDoc(productId, 5000)
    const sell = () =>
      createInvoice(deps, admin, {
        id: newUuid(),
        customerId: null,
        items: [{ productId, quantity: 1000, unitPrice: 10_000, discount: 0 }],
        discount: 0,
        paidCash: 10_000,
        paidTransfer: 0,
      }).then((r) => r.invoice)
    const returned = await sell()
    const { saleReturn } = await createSaleReturn(deps, admin, returned.id, {
      id: newUuid(),
      items: [{ productId, quantity: 1000 }],
      refundMethod: 'CASH',
    })
    const cancelled = await sell()
    await cancelInvoice(deps, admin, cancelled.id, { reason: 'Bán nhầm' })

    const card = await getStockCard(deps, admin, { limit: 4, productId, warehouseId })

    expect(card.items.map((line) => [line.docNo, line.isReturn, line.isReversal])).toEqual([
      [cancelled.invoiceNo, false, true],
      [cancelled.invoiceNo, false, false],
      [saleReturn.docNo, true, false],
      [returned.invoiceNo, false, false],
    ])
  })

  it('R5, R12: phiếu chuyển của cửa hàng khác hiện số, loại và bút toán đảo khi huỷ', async () => {
    const productId = await createProduct()
    const elsewhere = await createStore({ code: `S${newUuid().slice(-8)}` })
    const source = await createWarehouse({ storeId: elsewhere })
    const otherAdmin = { ...admin, currentStoreId: elsewhere }
    await createImportDoc(deps, otherAdmin, {
      id: newUuid(),
      warehouseId: source,
      reason: 'PURCHASE',
      supplierName: '',
      note: '',
      status: 'DONE',
      items: [{ productId, quantity: 5000, unitPrice: 1 }],
    })
    const { doc } = await createTransferDoc(deps, otherAdmin, {
      id: newUuid(),
      warehouseId: source,
      toWarehouseId: warehouseId,
      note: '',
      items: [{ productId, quantity: 5000 }],
    })
    await cancelInventoryDoc(deps, otherAdmin, doc.id, { reason: 'Chuyển nhầm' })

    const card = await getStockCard(deps, admin, { limit: 50, productId, warehouseId })

    expect(card.items.map((line) => [line.docNo, line.docType, line.isReversal])).toEqual([
      [doc.docNo, 'TRANSFER', true],
      [doc.docNo, 'TRANSFER', false],
    ])
  })

  it('R12: Admin thấy số phiếu của cửa hàng khác ở kho tổng', async () => {
    const productId = await createProduct()
    const shared = await createWarehouse({ storeId: null })
    const elsewhere = await createStore({ code: `S${newUuid().slice(-8)}` })
    const otherAdmin = { ...admin, currentStoreId: elsewhere }
    const { doc } = await createImportDoc(deps, otherAdmin, {
      id: newUuid(),
      warehouseId: shared,
      reason: 'PURCHASE',
      supplierName: '',
      note: '',
      status: 'DONE',
      items: [{ productId, quantity: 1000, unitPrice: 1 }],
    })

    const card = await getStockCard(deps, admin, { limit: 50, productId, warehouseId: shared })

    expect(card.items).toMatchObject([{ docNo: doc.docNo, docType: 'IMPORT', quantityAfter: 1000 }])
  })
})
