import { type CreateInvoiceInput, ErrorCode, InvoiceListQuery, newUuid } from '@kimhuyhoang/shared'
import { eq, sum } from 'drizzle-orm'
import { beforeEach, describe, expect, it } from 'vitest'
import { changeStock, createProduct, createStore, createWarehouse, db } from '../../../test/factories/catalog'
import { createDebtor } from '../../../test/factories/customers'
import { createUser, testDeps } from '../../../test/factories/users'
import { products } from '../../db/schema/catalog'
import { customerDebtLedger } from '../../db/schema/customers'
import { stores } from '../../db/schema/stores'
import type { Actor } from '../deps'
import { cancelInvoice, cancelSaleReturn, createInvoice, createSaleReturn, listInvoices } from '../sales'
import { compareStores, getDashboard } from '.'

const { deps, clock } = testDeps()
// 10/12/2026 12:00 giờ Việt Nam.
const NOON = Date.UTC(2026, 11, 10, 5)
const DAY = 86_400_000

let storeId: string
let warehouseId: string
let productId: string
let staff: Actor
let colleague: Actor
let admin: Actor

const actorFor = async (role: 'ADMIN' | 'USER'): Promise<Actor> => {
  const user = await createUser({ role })
  return {
    userId: user.id,
    username: user.username,
    fullName: user.fullName,
    role,
    sessionId: '',
    currentStoreId: storeId,
  }
}

async function stockedStore(name = 'Cửa hàng thử') {
  const id = await createStore({ code: `S${newUuid().slice(-8)}`, name })
  const warehouse = await createWarehouse({ storeId: id, isDefaultForStore: true })
  await changeStock(productId, warehouse, 100_000).run()
  return { id, warehouse }
}

beforeEach(async () => {
  clock.now = NOON
  productId = await createProduct({ costPrice: 3000 })
  const store = await stockedStore()
  storeId = store.id
  warehouseId = store.warehouse
  staff = await actorFor('USER')
  colleague = await actorFor('USER')
  admin = await actorFor('ADMIN')
})

/** Bán `quantity` món giá 10.000đ; mặc định khách lẻ trả đủ. */
async function sell(seller: Actor, quantity = 1, values: Partial<CreateInvoiceInput> = {}) {
  clock.now += 1000
  const { invoice } = await createInvoice(deps, seller, {
    id: newUuid(clock.now),
    customerId: null,
    items: [{ productId, quantity: quantity * 1000, unitPrice: 10_000, discount: 0 }],
    discount: 0,
    paidCash: quantity * 10_000,
    paidTransfer: 0,
    ...values,
  })
  return invoice
}

async function giveBack(actor: Actor, invoiceId: string, quantity = 1) {
  clock.now += 1000
  const { saleReturn } = await createSaleReturn(deps, actor, invoiceId, {
    id: newUuid(clock.now),
    items: [{ productId, quantity: quantity * 1000 }],
    refundMethod: 'CASH',
  })
  return saleReturn
}

const salesOf = async (actor: Actor) => {
  const { revenue, invoiceCount, returnTotal } = await getDashboard(deps, actor)
  return { revenue, invoiceCount, returnTotal }
}

describe('doanh thu hôm nay', () => {
  it('chưa bán gì thì mọi số bằng 0', async () => {
    expect(await salesOf(admin)).toEqual({ revenue: 0, invoiceCount: 0, returnTotal: 0 })
  })

  it('cộng tiền và đếm hoá đơn của cửa hàng đang làm việc', async () => {
    await sell(staff, 2)
    await sell(colleague, 1)

    expect(await salesOf(admin)).toEqual({ revenue: 30_000, invoiceCount: 2, returnTotal: 0 })
  })

  it('R12: nhân viên chỉ tính hoá đơn của mình', async () => {
    await sell(staff, 2)
    await sell(colleague, 1)

    expect(await salesOf(staff)).toEqual({ revenue: 20_000, invoiceCount: 1, returnTotal: 0 })
  })

  it('R12: không tính hoá đơn của cửa hàng khác', async () => {
    const other = await stockedStore()
    await sell({ ...staff, currentStoreId: other.id })

    expect(await salesOf(staff)).toMatchObject({ revenue: 0, invoiceCount: 0 })
    expect(await salesOf(admin)).toMatchObject({ revenue: 0, invoiceCount: 0 })
  })

  it('R5: hoá đơn đã huỷ không được tính', async () => {
    const cancelled = await sell(staff, 2)
    await sell(staff, 1)
    await cancelInvoice(deps, admin, cancelled.id, { reason: 'Nhập sai' })

    expect(await salesOf(staff)).toMatchObject({ revenue: 10_000, invoiceCount: 1 })
  })

  it('tính theo ngày bán giờ Việt Nam: từ 00:00 hôm nay, không lấy hôm qua', async () => {
    // 09/12 23:59 giờ VN và 10/12 00:01 giờ VN.
    clock.now = Date.UTC(2026, 11, 9, 16, 59)
    await sell(staff, 5)
    clock.now = Date.UTC(2026, 11, 9, 17, 1)
    await sell(staff, 1)
    clock.now = NOON

    expect(await salesOf(staff)).toMatchObject({ revenue: 10_000, invoiceCount: 1 })
  })

  it('hoá đơn nhập hôm nay cho ngày bán hôm qua không được tính', async () => {
    await sell(staff, 1, { soldDate: '2026-12-09' })

    expect(await salesOf(staff)).toMatchObject({ revenue: 0, invoiceCount: 0 })
  })

  it('khớp với lịch sử bán hàng lọc hôm nay, trạng thái hoàn thành', async () => {
    await sell(staff, 3)
    await sell(staff, 1)
    await sell(colleague, 2)
    const cancelled = await sell(staff, 4)
    await cancelInvoice(deps, admin, cancelled.id, { reason: 'Nhập sai' })
    await sell(staff, 5, { soldDate: '2026-12-09' })

    for (const actor of [staff, admin]) {
      const history = await listInvoices(
        deps,
        actor,
        InvoiceListQuery.parse({ from: '2026-12-10', to: '2026-12-10', status: 'DONE' }),
      )
      expect(await salesOf(actor)).toMatchObject({
        revenue: history.items.reduce((total, invoice) => total + invoice.total, 0),
        invoiceCount: history.total,
      })
    }
  })
})

describe('chưa có cửa hàng đang làm việc', () => {
  it('Admin vẫn xem được trang, doanh số bằng 0', async () => {
    await sell(staff, 1)

    expect(await salesOf({ ...admin, currentStoreId: null })).toEqual({
      revenue: 0,
      invoiceCount: 0,
      returnTotal: 0,
    })
  })

  it('R12: nhân viên bị từ chối', async () => {
    await expect(getDashboard(deps, { ...staff, currentStoreId: null })).rejects.toMatchObject({
      code: ErrorCode.Forbidden,
    })
  })
})

describe('tiền hàng trả hôm nay', () => {
  it('tách riêng khỏi doanh thu và không làm đổi số hoá đơn', async () => {
    const invoice = await sell(staff, 3)
    await giveBack(staff, invoice.id, 1)

    expect(await salesOf(staff)).toEqual({ revenue: 30_000, invoiceCount: 1, returnTotal: 10_000 })
  })

  it('tính theo ngày lập phiếu trả, kể cả khi hoá đơn bán từ hôm trước', async () => {
    clock.now = NOON - DAY
    const invoice = await sell(staff, 2)
    clock.now = NOON
    await giveBack(staff, invoice.id, 2)

    expect(await salesOf(staff)).toEqual({ revenue: 0, invoiceCount: 0, returnTotal: 20_000 })
  })

  it('phiếu trả hôm qua không được tính', async () => {
    clock.now = NOON - DAY
    const invoice = await sell(staff, 2)
    await giveBack(staff, invoice.id)
    clock.now = NOON

    expect(await salesOf(staff)).toMatchObject({ returnTotal: 0 })
  })

  it('R5: phiếu trả đã huỷ không được tính', async () => {
    const invoice = await sell(staff, 2)
    const saleReturn = await giveBack(staff, invoice.id)
    await cancelSaleReturn(deps, admin, saleReturn.id, { reason: 'Nhập sai' })

    expect(await salesOf(staff)).toMatchObject({ revenue: 20_000, returnTotal: 0 })
  })

  it('R12: phiếu Admin lập cho hoá đơn của nhân viên tính cho nhân viên đó, không cho người khác', async () => {
    const invoice = await sell(staff, 2)
    await sell(colleague, 1)
    await giveBack(admin, invoice.id)

    expect(await salesOf(staff)).toMatchObject({ returnTotal: 10_000 })
    expect(await salesOf(colleague)).toMatchObject({ returnTotal: 0 })
    expect(await salesOf(admin)).toMatchObject({ returnTotal: 10_000 })
  })
})

describe('tổng nợ phải thu', () => {
  it('R11: bằng tổng sổ công nợ của mọi khách ở mọi cửa hàng', async () => {
    const before = (await getDashboard(deps, staff)).totalDebt
    const other = await stockedStore()
    await sell(staff, 2, { customerId: await createDebtor(), paidCash: 5000 })
    await sell({ ...colleague, currentStoreId: other.id }, 1, {
      customerId: await createDebtor(),
      paidCash: 0,
    })

    const { totalDebt } = await getDashboard(deps, staff)

    const [ledger] = await db.select({ total: sum(customerDebtLedger.amount) }).from(customerDebtLedger)
    expect(totalDebt - before).toBe(25_000)
    expect(totalDebt).toBe(Number(ledger?.total))
  })
})

describe('hàng sắp hết', () => {
  const lowProduct = async (minStock: number, quantity: number, warehouse = warehouseId) => {
    const id = await createProduct({ minStock })
    if (quantity) await changeStock(id, warehouse, quantity).run()
    return id
  }

  it('đếm hàng dưới tồn tối thiểu và trả tối đa 5 dòng đầu', async () => {
    const before = (await getDashboard(deps, staff)).lowStockCount
    for (let i = 0; i < 7; i++) await lowProduct(10_000, 1000)

    const dashboard = await getDashboard(deps, staff)

    expect(dashboard.lowStockCount).toBe(before + 7)
    expect(dashboard.lowStock).toHaveLength(5)
    for (const line of dashboard.lowStock) expect(line.quantity).toBeLessThan(line.minStock)
  })

  it('R10: hàng ngừng kinh doanh không được tính', async () => {
    const id = await lowProduct(10_000, 1000)
    const before = (await getDashboard(deps, staff)).lowStockCount
    await db.update(products).set({ isActive: false }).where(eq(products.id, id))

    expect((await getDashboard(deps, staff)).lowStockCount).toBe(before - 1)
  })

  it('R12: nhân viên tính tồn kho cửa hàng mình; Admin tính mọi kho', async () => {
    const other = await stockedStore()
    const asStaff = (await getDashboard(deps, staff)).lowStockCount
    const asAdmin = (await getDashboard(deps, admin)).lowStockCount
    // Đủ hàng nếu tính mọi kho, nhưng cửa hàng đang làm việc không có cái nào.
    await lowProduct(10_000, 20_000, other.warehouse)

    expect((await getDashboard(deps, staff)).lowStockCount).toBe(asStaff + 1)
    expect((await getDashboard(deps, admin)).lowStockCount).toBe(asAdmin)
  })

  it('không có hàng nào sắp hết thì danh sách rỗng và đếm 0', async () => {
    await db.update(products).set({ minStock: 0 })

    expect(await getDashboard(deps, staff)).toMatchObject({ lowStockCount: 0, lowStock: [] })
  })
})

describe('so sánh giữa các cửa hàng', () => {
  it('mỗi cửa hàng đang hoạt động một dòng, kể cả chưa bán được gì', async () => {
    const busy = await stockedStore('Chi nhánh bán được')
    const idle = await stockedStore('Chi nhánh chưa bán')
    const invoice = await sell({ ...staff, currentStoreId: busy.id }, 3)
    await giveBack({ ...admin, currentStoreId: busy.id }, invoice.id)
    await sell(staff, 1)

    const { items } = await compareStores(deps)

    const rowOf = (id: string) => items.find((item) => item.storeId === id)
    expect(rowOf(busy.id)).toEqual({
      storeId: busy.id,
      storeName: 'Chi nhánh bán được',
      revenue: 30_000,
      invoiceCount: 1,
      returnTotal: 10_000,
    })
    expect(rowOf(idle.id)).toMatchObject({ revenue: 0, invoiceCount: 0, returnTotal: 0 })
    expect(rowOf(storeId)).toMatchObject({ revenue: 10_000, invoiceCount: 1 })
  })

  it('R5: bỏ hoá đơn đã huỷ và hoá đơn ngày khác', async () => {
    const cancelled = await sell(staff, 2)
    await cancelInvoice(deps, admin, cancelled.id, { reason: 'Nhập sai' })
    await sell(staff, 1, { soldDate: '2026-12-09' })

    const { items } = await compareStores(deps)

    expect(items.find((item) => item.storeId === storeId)).toMatchObject({ revenue: 0, invoiceCount: 0 })
  })

  it('bỏ cửa hàng đã ngừng hoạt động', async () => {
    await db.update(stores).set({ isActive: false }).where(eq(stores.id, storeId))

    const { items } = await compareStores(deps)

    expect(items.map((item) => item.storeId)).not.toContain(storeId)
  })
})
