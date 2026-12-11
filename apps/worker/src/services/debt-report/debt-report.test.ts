import { type DebtMovementQuery, ErrorCode, newUuid, vnDayRange } from '@kimhuyhoang/shared'
import { eq, sum } from 'drizzle-orm'
import { beforeEach, describe, expect, it } from 'vitest'
import { changeStock, createProduct, createStore, createWarehouse, db } from '../../../test/factories/catalog'
import { createDebtor } from '../../../test/factories/customers'
import { createUser, testDeps } from '../../../test/factories/users'
import { runBatch } from '../../db/batch'
import { customerDebtLedger, customers } from '../../db/schema/customers'
import { createDebtAdjustment } from '../debt-adjustments'
import { buildDebit } from '../debt'
import { createDebtPayment } from '../debt-payments'
import type { Actor } from '../deps'
import { cancelInvoice, cancelSaleReturn, createInvoice, createSaleReturn } from '../sales'
import { getDebtMovements, getDebtReport } from '.'

const { deps, clock } = testDeps()
const TODAY = '2026-06-30'
const MARCH = { from: '2026-03-01', to: '2026-03-31' }

/** Đặt đồng hồ tới 12 giờ trưa (hoặc lệch `offsetMs` từ 00:00) của một ngày giờ Việt Nam. */
const at = (date: string, offsetMs = 12 * 3_600_000) => {
  clock.now = vnDayRange(date).start + offsetMs
}

/** Cửa hàng có kho bán, một món đủ tồn và một Admin đang làm việc ở đó. */
async function openShop(name: string) {
  const storeId = await createStore({ code: `S${newUuid().slice(-8)}`, name })
  const warehouseId = await createWarehouse({ storeId, isDefaultForStore: true })
  const productId = await createProduct()
  await changeStock(productId, warehouseId, 1_000_000).run()
  const user = await createUser({ role: 'ADMIN' })
  const admin: Actor = {
    userId: user.id,
    username: user.username,
    fullName: user.fullName,
    role: 'ADMIN',
    sessionId: '',
    currentStoreId: storeId,
  }
  return { storeId, productId, admin }
}

type Shop = Awaited<ReturnType<typeof openShop>>

let shop: Shop
let customerId: string

beforeEach(async () => {
  at('2026-03-05')
  shop = await openShop('Cửa hàng A')
  customerId = await createDebtor(100_000_000)
})

/** Bán chịu một món giá `price`. */
async function owe(price: number, where: Shop = shop) {
  clock.now += 1
  const { invoice } = await createInvoice(deps, where.admin, {
    id: newUuid(clock.now),
    customerId,
    items: [{ productId: where.productId, quantity: 1000, unitPrice: price, discount: 0 }],
    discount: 0,
    paidCash: 0,
    paidTransfer: 0,
  })
  return invoice
}

async function pay(amount: number, where: Shop = shop) {
  clock.now += 1
  const input = { id: newUuid(clock.now), customerId, amount, method: 'CASH' as const, note: '' }
  return (await createDebtPayment(deps, where.admin, input)).payment
}

async function adjust(direction: 'INCREASE' | 'DECREASE', amount: number) {
  clock.now += 1
  await createDebtAdjustment(deps, shop.admin, {
    id: newUuid(clock.now),
    customerId,
    direction,
    amount,
    reason: 'Thử',
  })
}

async function giveBack(invoiceId: string) {
  clock.now += 1
  const { saleReturn } = await createSaleReturn(deps, shop.admin, invoiceId, {
    id: newUuid(clock.now),
    items: [{ productId: shop.productId, quantity: 1000 }],
    refundMethod: 'CASH',
  })
  return saleReturn
}

async function cancel(invoiceId: string) {
  clock.now += 1
  await cancelInvoice(deps, shop.admin, invoiceId, { reason: 'Nhầm' })
}

const outstanding = (storeId?: string) => getDebtReport(deps, shop.admin, { storeId })

const movements = (query: Partial<DebtMovementQuery> = {}) =>
  getDebtMovements(deps, shop.admin, { ...MARCH, storeId: shop.storeId, ...query })

const byAge = (UP_TO_30 = 0, FROM_31_TO_60 = 0, OVER_60 = 0) => ({ UP_TO_30, FROM_31_TO_60, OVER_60 })

const figures = (newDebt = 0, collected = 0, returned = 0, adjusted = 0) => ({
  newDebt,
  collected,
  returned,
  adjusted,
  netChange: newDebt - collected - returned + adjusted,
})

async function totalBalance() {
  const row = await db
    .select({ total: sum(customers.debtBalance).mapWith(Number) })
    .from(customers)
    .get()
  return row?.total ?? 0
}

describe('nợ phải thu hiện tại', () => {
  it('cửa hàng không còn hoá đơn nợ thì không có dòng nào', async () => {
    at(TODAY)

    expect(await outstanding(shop.storeId)).toEqual({ total: 0, byAge: byAge(), uninvoiced: 0, stores: [] })
  })

  it('F8: chia theo tuổi của từng hoá đơn, đúng ranh giới 30/31 và 60/61 ngày Việt Nam', async () => {
    // Hôm nay 30/06: 31/05 là 30 ngày, 30/05 là 31 ngày, 01/05 là 60 ngày, 30/04 là 61 ngày.
    for (const [date, price] of [
      ['2026-04-30', 1000],
      ['2026-05-01', 2000],
      ['2026-05-30', 4000],
      ['2026-05-31', 8000],
      [TODAY, 16_000],
    ] as const) {
      at(date)
      await owe(price)
    }
    at(TODAY, 23 * 3_600_000)

    const report = await outstanding(shop.storeId)

    expect(report.byAge).toEqual(byAge(24_000, 6000, 1000))
    expect(report.total).toBe(31_000)
    expect(report.stores).toEqual([
      { storeId: shop.storeId, storeName: 'Cửa hàng A', total: 31_000, byAge: byAge(24_000, 6000, 1000) },
    ])
  })

  it('R11: chỉ tính phần còn nợ sau khi thu, trả hàng, điều chỉnh giảm và huỷ hoá đơn', async () => {
    await owe(100_000)
    const returned = await owe(50_000)
    const cancelled = await owe(70_000)
    await pay(30_000)
    await giveBack(returned.id)
    await cancel(cancelled.id)
    await adjust('DECREASE', 20_000)

    const report = await outstanding(shop.storeId)

    expect(report.total).toBe(50_000)
  })

  it('R11: tổng nợ bằng tổng dư nợ của khách và tổng sổ công nợ, nợ điều chỉnh nằm riêng', async () => {
    const other = await openShop('Cửa hàng B')
    const { uninvoiced: uninvoicedBefore } = await outstanding()
    const first = await owe(100_000)
    await owe(40_000, other)
    await pay(25_000, other)
    await giveBack(first.id)
    await owe(60_000)
    await adjust('INCREASE', 15_000)

    const report = await outstanding()
    const ledger = await db
      .select({ total: sum(customerDebtLedger.amount).mapWith(Number) })
      .from(customerDebtLedger)
      .get()

    expect(report.total).toBe(await totalBalance())
    expect(report.total).toBe(ledger?.total)
    const invoiced = report.stores.reduce((total, store) => total + store.total, 0)
    expect(invoiced + report.uninvoiced).toBe(report.total)
    const { UP_TO_30, FROM_31_TO_60, OVER_60 } = report.byAge
    expect(UP_TO_30 + FROM_31_TO_60 + OVER_60).toBe(invoiced)
    expect(report.uninvoiced - uninvoicedBefore).toBe(15_000)
    // Thu ở B trừ hoá đơn cũ nhất (ở A), rồi hàng trả bù hết phần còn lại của hoá đơn đó.
    const totals = new Map(report.stores.map((store) => [store.storeId, store.total]))
    expect(totals.get(shop.storeId)).toBe(60_000)
    expect(totals.get(other.storeId)).toBe(40_000)
  })

  it('R11: lọc một cửa hàng thì chỉ tính hoá đơn còn nợ ở đó, không gồm nợ điều chỉnh', async () => {
    const other = await openShop('Cửa hàng B')
    await owe(100_000)
    await owe(40_000, other)
    await adjust('INCREASE', 15_000)

    expect(await outstanding(other.storeId)).toMatchObject({ total: 40_000, uninvoiced: 0 })
    expect(await outstanding(shop.storeId)).toMatchObject({ total: 100_000, uninvoiced: 0 })
  })
})

describe('phát sinh nợ và thu nợ trong kỳ', () => {
  it('không có bút toán thì không có dòng nào và tổng bằng 0', async () => {
    expect(await movements()).toEqual({ items: [], totals: figures() })
  })

  it('R11: tách nợ phát sinh, thu nợ, trả hàng, điều chỉnh; tổng khớp thay đổi dư nợ', async () => {
    await owe(100_000)
    const returned = await owe(50_000)
    await pay(30_000)
    await giveBack(returned.id)
    await adjust('INCREASE', 15_000)
    await adjust('DECREASE', 5000)

    const report = await movements()

    const expected = figures(150_000, 30_000, 50_000, 10_000)
    expect(report).toEqual({
      items: [{ storeId: shop.storeId, storeName: 'Cửa hàng A', ...expected }],
      totals: expected,
    })
    const customer = await db.select().from(customers).where(eq(customers.id, customerId)).get()
    expect(report.totals.netChange).toBe(customer?.debtBalance)
  })

  it('R5: huỷ hoá đơn và huỷ phiếu trả trừ vào đúng cột, ở kỳ diễn ra việc huỷ', async () => {
    const kept = await owe(100_000)
    const cancelled = await owe(70_000)
    const saleReturn = await giveBack(kept.id)

    at('2026-04-10')
    await cancel(cancelled.id)
    clock.now += 1
    await cancelSaleReturn(deps, shop.admin, saleReturn.id, { reason: 'Nhầm' })

    expect((await movements()).totals).toEqual(figures(170_000, 0, 100_000, 0))
    expect((await movements({ from: '2026-04-01', to: '2026-04-30' })).totals).toEqual(
      figures(-70_000, 0, -100_000, 0),
    )
  })

  it('R5: bút toán đảo của phiếu thu bị huỷ trừ vào số đã thu', async () => {
    await owe(100_000)
    const payment = await pay(40_000)
    await runBatch(
      db,
      buildDebit(db, {
        customerId,
        storeId: shop.storeId,
        amount: 40_000,
        refType: 'PAYMENT',
        refId: payment.id,
        createdBy: shop.admin.userId,
        now: clock.now + 1,
        newId: newUuid,
      }),
    )

    expect((await movements()).totals).toEqual(figures(100_000))
  })

  it('R11: thu nợ tính cho cửa hàng thu tiền, không phải nơi bán', async () => {
    const other = await openShop('Cửa hàng B')
    await owe(100_000)
    await pay(40_000, other)

    expect((await movements()).totals).toEqual(figures(100_000))
    expect((await movements({ storeId: other.storeId })).totals).toEqual(figures(0, 40_000))
    const everywhere = await movements({ storeId: undefined })
    expect(everywhere.items.map((row) => row.storeId)).toEqual(
      expect.arrayContaining([shop.storeId, other.storeId]),
    )
  })

  it('kỳ tính theo ngày Việt Nam, gồm cả hai đầu', async () => {
    for (const [date, offsetMs, price] of [
      ['2026-02-28', 86_399_000, 1000],
      ['2026-03-01', 0, 2000],
      ['2026-03-31', 86_399_000, 4000],
      ['2026-04-01', 0, 8000],
    ] as const) {
      at(date, offsetMs)
      await owe(price)
    }

    expect((await movements()).totals).toEqual(figures(6000))
  })
})

describe('quyền xem báo cáo công nợ', () => {
  it.each([
    ['nợ phải thu', (actor: Actor) => getDebtReport(deps, actor, {})],
    ['biến động nợ', (actor: Actor) => getDebtMovements(deps, actor, MARCH)],
  ])('R12: nhân viên xem %s bị từ chối ngay ở service', async (_label, read) => {
    await expect(read({ ...shop.admin, role: 'USER' })).rejects.toMatchObject({ code: ErrorCode.Forbidden })
  })
})
