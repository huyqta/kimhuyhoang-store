import {
  DomainError,
  ErrorCode,
  newUuid,
  type StockMovementReportQuery,
  toVnDateString,
  vnDayRange,
} from '@kimhuyhoang/shared'
import { beforeEach, describe, expect, it } from 'vitest'
import { createCategory, createProduct, createStore, createWarehouse } from '../../../test/factories/catalog'
import { createUser, testDeps } from '../../../test/factories/users'
import type { Actor } from '../deps'
import { cancelInventoryDoc, createExportDoc, createImportDoc, createTransferDoc } from '../inventory-docs'
import { listStock, listStockMovementReport } from '.'

const { deps, clock } = testDeps()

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

/** Đặt đồng hồ tới một thời điểm giờ Việt Nam. */
const at = (date: string, offsetMs = 12 * 3_600_000) => {
  clock.now = vnDayRange(date).start + offsetMs
}

const importDoc = (productId: string, quantity: number, to = warehouseId) =>
  createImportDoc(deps, admin, {
    id: newUuid(),
    warehouseId: to,
    reason: 'PURCHASE',
    supplierName: '',
    note: '',
    status: 'DONE',
    items: [{ productId, quantity, unitPrice: 100 }],
  }).then((r) => r.doc)

const exportDoc = (productId: string, quantity: number) =>
  createExportDoc(deps, admin, {
    id: newUuid(),
    warehouseId,
    reason: 'DISPOSAL',
    note: '',
    items: [{ productId, quantity }],
  })

const transfer = (productId: string, quantity: number) =>
  createTransferDoc(deps, admin, {
    id: newUuid(),
    warehouseId,
    toWarehouseId: otherId,
    note: '',
    items: [{ productId, quantity }],
  })

const report = async (filters: Partial<StockMovementReportQuery> = {}, actor = admin) =>
  (
    await listStockMovementReport(deps, actor, {
      limit: 200,
      storeId,
      from: '2026-03-01',
      to: '2026-03-31',
      ...filters,
    })
  ).items

const figures = (opening: number, incoming: number, outgoing: number, closing: number) => ({
  openingQuantity: opening,
  inQuantity: incoming,
  outQuantity: outgoing,
  closingQuantity: closing,
})

describe('báo cáo xuất – nhập – tồn', () => {
  it('R1: tồn đầu là phát sinh trước kỳ; nhập, xuất trong kỳ; phát sinh sau kỳ không tính', async () => {
    const productId = await createProduct({ name: 'Bút', unit: 'cây' })
    at('2026-02-10')
    await importDoc(productId, 10_000)
    await exportDoc(productId, 3000)
    at('2026-03-05')
    await importDoc(productId, 5000)
    await exportDoc(productId, 1500)
    at('2026-04-02')
    await importDoc(productId, 99_000)

    expect(await report()).toMatchObject([
      { id: productId, name: 'Bút', unit: 'cây', ...figures(7000, 5000, 1500, 10_500) },
    ])
  })

  it('kỳ tính cả hai đầu theo ngày giờ Việt Nam', async () => {
    const productId = await createProduct()
    at('2026-03-01', -1)
    await importDoc(productId, 1000)
    at('2026-03-01', 0)
    await importDoc(productId, 2000)
    at('2026-04-01', -1)
    await importDoc(productId, 4000)
    at('2026-04-01', 0)
    await importDoc(productId, 8000)

    expect(await report()).toMatchObject([figures(1000, 6000, 0, 7000)])
  })

  it('R1: tồn cuối kỳ tính đến hôm nay bằng tồn hiện tại, kể cả sau chuyển kho và huỷ phiếu', async () => {
    const pen = await createProduct()
    const rice = await createProduct()
    at('2026-02-10')
    await importDoc(pen, 10_000)
    await importDoc(rice, 2500, otherId)
    at('2026-03-05')
    await transfer(pen, 4000)
    const wrong = await importDoc(rice, 7000)
    await cancelInventoryDoc(deps, admin, wrong.id, { reason: 'Nhập nhầm' })
    await exportDoc(pen, 1000)

    for (const scope of [{}, { warehouseId }, { warehouseId: otherId }]) {
      const lines = await report({ ...scope, to: toVnDateString(clock.now) })
      const current = await listStock(deps, admin, { limit: 200, storeId, ...scope })

      for (const productId of [pen, rice]) {
        const onHand = current.items
          .filter((line) => line.productId === productId)
          .reduce((total, line) => total + line.quantity, 0)
        expect(lines.find((line) => line.id === productId)?.closingQuantity ?? 0).toBe(onHand)
      }
    }
  })

  it('R5: phiếu huỷ trong kỳ hiện cả bút toán gốc và bút toán đảo', async () => {
    const productId = await createProduct()
    at('2026-03-05')
    const doc = await importDoc(productId, 7000)
    await cancelInventoryDoc(deps, admin, doc.id, { reason: 'Nhập nhầm' })

    expect(await report()).toMatchObject([figures(0, 7000, 7000, 0)])
  })

  it('lọc một kho thì chuyển kho là xuất ở kho nguồn và nhập ở kho đích', async () => {
    const productId = await createProduct()
    at('2026-03-05')
    await importDoc(productId, 10_000)
    await transfer(productId, 4000)

    expect(await report({ warehouseId })).toMatchObject([figures(0, 10_000, 4000, 6000)])
    expect(await report({ warehouseId: otherId })).toMatchObject([figures(0, 4000, 0, 4000)])
    expect(await report()).toMatchObject([figures(0, 14_000, 4000, 10_000)])
  })

  it('bỏ hàng không có tồn đầu và không phát sinh trong kỳ; giữ hàng chỉ có tồn đầu', async () => {
    const idle = await createProduct()
    const usedUp = await createProduct()
    const later = await createProduct()
    at('2026-02-10')
    await importDoc(idle, 1000)
    await importDoc(usedUp, 1000)
    await exportDoc(usedUp, 1000)
    at('2026-04-02')
    await importDoc(later, 1000)

    expect(await report()).toMatchObject([{ id: idle, ...figures(1000, 0, 0, 1000) }])
  })

  it('R10: hàng ngừng kinh doanh vẫn có; lọc nhóm gồm cả nhóm con', async () => {
    const parent = await createCategory()
    const child = await createCategory({ parentId: parent })
    const retired = await createProduct({ categoryId: child, isActive: false })
    const other = await createProduct()
    at('2026-03-05')
    await importDoc(retired, 1000)
    await importDoc(other, 1000)

    expect(await report({ categoryId: parent })).toMatchObject([{ id: retired, isActive: false }])
  })

  it('phân trang theo hàng, không mất và không lặp dòng', async () => {
    const ids = [await createProduct(), await createProduct(), await createProduct()]
    at('2026-03-05')
    for (const id of ids) await importDoc(id, 1000)
    const query = { limit: 2, storeId, from: '2026-03-01', to: '2026-03-31' }

    const first = await listStockMovementReport(deps, admin, query)
    const second = await listStockMovementReport(deps, admin, {
      ...query,
      cursor: first.nextCursor ?? '',
    })

    expect([...first.items, ...second.items].map((line) => line.id)).toEqual([...ids].sort())
    expect(second.nextCursor).toBeNull()
  })

  it('R12: nhân viên không xem được báo cáo', async () => {
    await expect(report({}, { ...admin, role: 'USER' })).rejects.toMatchObject({ code: ErrorCode.Forbidden })
  })

  it('kho không thuộc cửa hàng đang lọc là không tìm thấy', async () => {
    const elsewhere = await createWarehouse()

    const error = await report({ warehouseId: elsewhere }).catch((e: unknown) => e)

    expect(error).toBeInstanceOf(DomainError)
    expect(error).toMatchObject({ code: ErrorCode.NotFound })
  })
})
