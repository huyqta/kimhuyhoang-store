import {
  type CreateInvoiceInput,
  ErrorCode,
  InvoiceQuery,
  newUuid,
  toVnDateString,
} from '@kimhuyhoang/shared'
import { eq } from 'drizzle-orm'
import { beforeEach, describe, expect, it } from 'vitest'
import { changeStock, createProduct, createStore, createWarehouse, db } from '../../../test/factories/catalog'
import { createDebtor } from '../../../test/factories/customers'
import { createUser, testDeps } from '../../../test/factories/users'
import { invoices } from '../../db/schema/sales'
import type { Actor } from '../deps'
import { createInvoice, listInvoices } from '.'

const { deps, clock } = testDeps()
const DAY_MS = 86_400_000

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

const openStore = async () => {
  const id = await createStore({ code: `S${newUuid().slice(-8)}` })
  const warehouseId = await createWarehouse({ storeId: id, isDefaultForStore: true })
  await changeStock(productId, warehouseId, 100_000).run()
  return id
}

beforeEach(async () => {
  productId = await createProduct({ costPrice: 3000 })
  storeId = await openStore()
  staff = await actorFor('USER', 'Nhân viên Hoa')
  colleague = await actorFor('USER', 'Nhân viên Mai')
  admin = await actorFor('ADMIN', 'Quản trị')
})

/** Bán một món 10.000đ; mặc định khách lẻ trả đủ, bán hôm nay. */
const sell = async (seller: Actor, values: Partial<CreateInvoiceInput> = {}) => {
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
  listInvoices(deps, actor, InvoiceQuery.parse(query))

const idsOf = async (actor: Actor, query: Record<string, unknown> = {}) =>
  (await list(actor, query)).items.map((item) => item.id)

const daysAgo = (days: number) => toVnDateString(clock.now - days * DAY_MS)

describe('lịch sử bán hàng', () => {
  it('F6: mỗi dòng có số hoá đơn, ngày bán, khách, người bán và tiền', async () => {
    const customerId = await createDebtor(1_000_000, { name: 'Chị Lan' })
    const invoice = await sell(staff, { customerId, paidCash: 4000 })

    expect(await list(staff)).toEqual({
      items: [
        {
          id: invoice.id,
          invoiceNo: invoice.invoiceNo,
          status: 'DONE',
          soldAt: invoice.soldAt,
          customerName: 'Chị Lan',
          sellerName: 'Nhân viên Hoa',
          total: 10_000,
          debtAmount: 6000,
        },
      ],
      total: 1,
      page: 1,
      pageSize: 50,
    })
  })

  it('F6: lọc và sắp xếp theo ngày bán, không theo ngày nhập', async () => {
    const today = await sell(staff)
    // Nhập sau nhưng bán trước đó ba ngày.
    const backdated = await sell(staff, { soldDate: daysAgo(3) })

    expect(await idsOf(staff)).toEqual([today.id, backdated.id])
    expect(await idsOf(staff, { order: 'asc' })).toEqual([backdated.id, today.id])
    expect(await idsOf(staff, { from: daysAgo(3), to: daysAgo(3) })).toEqual([backdated.id])
    expect(await idsOf(staff, { from: daysAgo(0) })).toEqual([today.id])
  })

  it('F6: lọc theo khách', async () => {
    const customerId = await createDebtor()
    const known = await sell(staff, { customerId })
    await sell(staff)

    expect(await idsOf(staff, { customerId })).toEqual([known.id])
  })

  it('R5: hoá đơn đã huỷ vẫn nằm trong lịch sử và lọc được theo trạng thái', async () => {
    const kept = await sell(staff)
    const cancelled = await sell(staff)
    await db
      .update(invoices)
      .set({ status: 'CANCELLED', cancelledBy: admin.userId, cancelledAt: clock.now })
      .where(eq(invoices.id, cancelled.id))

    expect(await idsOf(staff)).toEqual([cancelled.id, kept.id])
    expect(await idsOf(staff, { status: 'CANCELLED' })).toEqual([cancelled.id])
    expect(await idsOf(staff, { status: 'DONE' })).toEqual([kept.id])
  })

  it('phân trang kèm tổng số dòng khớp bộ lọc', async () => {
    const first = await sell(staff)
    await sell(staff)
    await sell(staff)

    const page = await list(staff, { page: 2, pageSize: 2 })

    expect(page).toMatchObject({ total: 3, page: 2, pageSize: 2 })
    expect(page.items.map((item) => item.id)).toEqual([first.id])
  })
})

describe('phạm vi xem', () => {
  it('R12: nhân viên chỉ thấy hoá đơn của mình', async () => {
    const mine = await sell(staff)
    await sell(colleague)

    expect(await list(staff)).toMatchObject({ total: 1, items: [{ id: mine.id }] })
  })

  it('R12: nhân viên lọc theo người khác thì không thấy gì', async () => {
    await sell(colleague)

    expect(await list(staff, { createdBy: colleague.userId })).toMatchObject({ total: 0, items: [] })
  })

  it('R12: Admin thấy hoá đơn của mọi người trong cửa hàng và lọc được theo nhân viên', async () => {
    const hoa = await sell(staff)
    const mai = await sell(colleague)

    expect(await idsOf(admin)).toEqual([mai.id, hoa.id])
    expect(await idsOf(admin, { createdBy: staff.userId })).toEqual([hoa.id])
  })

  it('R12: chỉ thấy hoá đơn của cửa hàng đang làm việc, kể cả Admin', async () => {
    await sell(staff)
    const elsewhere = await openStore()

    expect(await idsOf({ ...staff, currentStoreId: elsewhere })).toEqual([])
    expect(await idsOf({ ...admin, currentStoreId: elsewhere })).toEqual([])
  })

  it('R12: chưa chọn cửa hàng thì bị từ chối', async () => {
    await expect(list({ ...staff, currentStoreId: null })).rejects.toMatchObject({
      code: ErrorCode.Forbidden,
    })
  })
})
