import { type CreateInvoiceInput, ErrorCode, InvoiceListQuery, newUuid } from '@kimhuyhoang/shared'
import { eq } from 'drizzle-orm'
import { beforeEach, describe, expect, it } from 'vitest'
import { changeStock, createProduct, createStore, createWarehouse, db } from '../../../test/factories/catalog'
import { createDebtor } from '../../../test/factories/customers'
import { createUser, testDeps } from '../../../test/factories/users'
import { invoices } from '../../db/schema/sales'
import { warehouses } from '../../db/schema/stores'
import type { Actor } from '../deps'
import { cancelSaleReturn, createInvoice, createSaleReturn, listInvoices } from '.'

const { deps, clock } = testDeps()
// 10/12/2026 12:00 giờ Việt Nam.
const NOON = Date.UTC(2026, 11, 10, 5)

let storeId: string
let productId: string
let staff: Actor
let colleague: Actor
let admin: Actor

const actorFor = async (role: 'ADMIN' | 'USER', fullName: string): Promise<Actor> => {
  const user = await createUser({ role, fullName })
  return {
    userId: user.id,
    username: user.username,
    fullName: user.fullName,
    role,
    sessionId: '',
    currentStoreId: storeId,
  }
}

async function stockedStore() {
  const id = await createStore({ code: `S${newUuid().slice(-8)}` })
  const warehouseId = await createWarehouse({ storeId: id, isDefaultForStore: true })
  await changeStock(productId, warehouseId, 100_000).run()
  return id
}

beforeEach(async () => {
  clock.now = NOON
  productId = await createProduct({ costPrice: 3000 })
  storeId = await stockedStore()
  staff = await actorFor('USER', 'Nhân viên Hoa')
  colleague = await actorFor('USER', 'Nhân viên Lan')
  admin = await actorFor('ADMIN', 'Quản trị')
})

/** Bán 1 món giá 10.000đ; mặc định khách lẻ trả đủ. */
const sell = async (seller = staff, values: Partial<CreateInvoiceInput> = {}) => {
  clock.now += 1000
  const { invoice } = await createInvoice(deps, seller, {
    id: newUuid(),
    customerId: null,
    items: [{ productId, quantity: 1000, unitPrice: 10_000, discount: 0 }],
    discount: 0,
    paidCash: 10_000,
    paidTransfer: 0,
    ...values,
  })
  return invoice
}

const list = (actor: Actor, query: Record<string, unknown> = {}) =>
  listInvoices(deps, actor, InvoiceListQuery.parse(query))

const ids = async (actor: Actor, query: Record<string, unknown> = {}) =>
  (await list(actor, query)).items.map((item) => item.id)

describe('danh sách hoá đơn', () => {
  it('F6: mỗi dòng có số hoá đơn, ngày bán, khách, người bán, tiền và trạng thái', async () => {
    const customerId = await createDebtor(1_000_000, { name: 'Chị Lan' })
    const invoice = await sell(staff, { customerId, paidCash: 4000 })

    expect(await list(staff)).toEqual({
      items: [
        {
          id: invoice.id,
          invoiceNo: invoice.invoiceNo,
          status: 'DONE',
          soldAt: invoice.soldAt,
          total: 10_000,
          debtAmount: 6000,
          customerName: 'Chị Lan',
          sellerName: 'Nhân viên Hoa',
          returnedTotal: 0,
          returnStatus: 'NONE',
        },
      ],
      total: 1,
      page: 1,
      pageSize: 50,
    })
  })

  it('khách lẻ thì không có tên khách', async () => {
    await sell()

    expect((await list(staff)).items[0]?.customerName).toBeNull()
  })

  it('F6: sắp theo ngày bán, đơn nhập bù nằm đúng ngày của nó', async () => {
    const today = await sell()
    const backdated = await sell(staff, { soldDate: '2026-12-08' })

    expect(await ids(staff)).toEqual([today.id, backdated.id])
    expect(await ids(staff, { order: 'asc' })).toEqual([backdated.id, today.id])
  })

  it('chia trang, kèm tổng số hoá đơn khớp bộ lọc', async () => {
    const first = await sell()
    await sell()
    await sell()

    const page = await list(staff, { page: 2, pageSize: 2 })

    expect(page).toMatchObject({ total: 3, page: 2, pageSize: 2 })
    expect(page.items.map((item) => item.id)).toEqual([first.id])
  })
})

/** Trả `quantity` (× 1000) của một mặt hàng trên hoá đơn. */
const giveBack = async (invoiceId: string, returned = productId, quantity = 1000) =>
  (
    await createSaleReturn(deps, staff, invoiceId, {
      id: newUuid(),
      items: [{ productId: returned, quantity }],
      refundMethod: 'CASH',
    })
  ).saleReturn

/** Bán hai món 10.000đ, kèm một món tặng giá 0 nếu có. */
const sellTwo = (gift?: string) =>
  sell(staff, {
    items: [
      { productId, quantity: 2000, unitPrice: 10_000, discount: 0 },
      ...(gift ? [{ productId: gift, quantity: 1000, unitPrice: 0, discount: 0 }] : []),
    ],
    paidCash: 20_000,
  })

const returnsOfRows = async () =>
  (await list(staff)).items.map(({ returnedTotal, returnStatus }) => ({ returnedTotal, returnStatus }))

const createGift = async () => {
  const gift = await createProduct({ costPrice: 0 })
  const warehouse = await db.select().from(warehouses).where(eq(warehouses.storeId, storeId)).get()
  await changeStock(gift, warehouse?.id ?? '', 1000).run()
  return gift
}

describe('hàng trả trên danh sách', () => {
  it('F5, F6: trả một phần thì hiện tiền hàng trả và trạng thái trả một phần', async () => {
    const invoice = await sellTwo()
    await giveBack(invoice.id)

    expect(await returnsOfRows()).toEqual([{ returnedTotal: 10_000, returnStatus: 'PARTIAL' }])
  })

  it('F5, F6: trả hết qua nhiều phiếu thì cộng dồn và là trả hết', async () => {
    const invoice = await sellTwo()
    await giveBack(invoice.id)
    await giveBack(invoice.id)

    expect(await returnsOfRows()).toEqual([{ returnedTotal: 20_000, returnStatus: 'FULL' }])
  })

  it('R5: phiếu trả đã huỷ không tính', async () => {
    const invoice = await sellTwo()
    await giveBack(invoice.id)
    const second = await giveBack(invoice.id)
    await cancelSaleReturn(deps, admin, second.id, { reason: 'Nhập nhầm' })

    expect(await returnsOfRows()).toEqual([{ returnedTotal: 10_000, returnStatus: 'PARTIAL' }])
  })

  it('R5: mọi phiếu trả đã huỷ thì coi như chưa trả', async () => {
    const invoice = await sellTwo()
    const only = await giveBack(invoice.id)
    await cancelSaleReturn(deps, admin, only.id, { reason: 'Nhập nhầm' })

    expect(await returnsOfRows()).toEqual([{ returnedTotal: 0, returnStatus: 'NONE' }])
  })

  it('F5: chỉ trả món tặng giá 0 thì vẫn là trả một phần', async () => {
    const gift = await createGift()
    const invoice = await sellTwo(gift)
    await giveBack(invoice.id, gift)

    expect(await returnsOfRows()).toEqual([{ returnedTotal: 0, returnStatus: 'PARTIAL' }])
  })

  it('F5: trả đủ tiền nhưng còn món tặng thì chưa phải trả hết', async () => {
    const invoice = await sellTwo(await createGift())
    await giveBack(invoice.id, productId, 2000)

    expect(await returnsOfRows()).toEqual([{ returnedTotal: 20_000, returnStatus: 'PARTIAL' }])
  })

  it('phiếu trả của hoá đơn này không tính sang hoá đơn khác cùng mặt hàng', async () => {
    const first = await sellTwo()
    await sellTwo()
    await giveBack(first.id, productId, 2000)

    expect(await returnsOfRows()).toEqual([
      { returnedTotal: 0, returnStatus: 'NONE' },
      { returnedTotal: 20_000, returnStatus: 'FULL' },
    ])
  })
})

describe('bộ lọc', () => {
  it('F6: khoảng ngày tính theo ngày bán, gồm cả hai đầu', async () => {
    await sell()
    const eighth = await sell(staff, { soldDate: '2026-12-08' })
    const ninth = await sell(staff, { soldDate: '2026-12-09' })
    await sell(staff, { soldDate: '2026-12-07' })

    expect(await ids(staff, { from: '2026-12-08', to: '2026-12-09' })).toEqual([ninth.id, eighth.id])
  })

  it('F6: lọc theo khách', async () => {
    const customerId = await createDebtor()
    const invoice = await sell(staff, { customerId })
    await sell()

    expect(await ids(staff, { customerId })).toEqual([invoice.id])
  })

  it('F6, R5: lọc theo trạng thái', async () => {
    const cancelled = await sell()
    const done = await sell()
    await db
      .update(invoices)
      .set({ status: 'CANCELLED', cancelledBy: admin.userId, cancelledAt: clock.now })
      .where(eq(invoices.id, cancelled.id))

    expect(await ids(staff, { status: 'CANCELLED' })).toEqual([cancelled.id])
    expect(await ids(staff, { status: 'DONE' })).toEqual([done.id])
  })

  it('F6: Admin lọc theo nhân viên', async () => {
    await sell(staff)
    const invoice = await sell(colleague)

    expect(await ids(admin, { createdBy: colleague.userId })).toEqual([invoice.id])
  })
})

describe('phạm vi quyền', () => {
  it('R12: nhân viên chỉ thấy hoá đơn của mình, Admin thấy của mọi người', async () => {
    const mine = await sell(staff)
    const theirs = await sell(colleague)

    expect(await list(staff)).toMatchObject({ total: 1, items: [{ id: mine.id }] })
    expect(await ids(admin)).toEqual([theirs.id, mine.id])
  })

  it('R12: nhân viên lọc theo người khác vẫn chỉ ra hoá đơn của mình', async () => {
    const mine = await sell(staff)
    await sell(colleague)

    expect(await ids(staff, { createdBy: colleague.userId })).toEqual([mine.id])
  })

  it('R12: chỉ thấy hoá đơn của cửa hàng đang làm việc, kể cả Admin', async () => {
    await sell(staff)
    const otherStore = await stockedStore()

    expect((await list({ ...staff, currentStoreId: otherStore })).total).toBe(0)
    expect((await list({ ...admin, currentStoreId: otherStore })).total).toBe(0)
  })

  it('R12: chưa chọn cửa hàng thì bị từ chối', async () => {
    await expect(list({ ...admin, currentStoreId: null })).rejects.toEqual(
      expect.objectContaining({ code: ErrorCode.Forbidden }),
    )
  })
})
