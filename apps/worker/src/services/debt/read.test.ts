import { ErrorCode, newUuid } from '@kimhuyhoang/shared'
import { eq } from 'drizzle-orm'
import { beforeEach, describe, expect, it } from 'vitest'
import { changeStock, createProduct, createStore, createWarehouse, db } from '../../../test/factories/catalog'
import { createDebtor } from '../../../test/factories/customers'
import { createUser, testDeps } from '../../../test/factories/users'
import { runBatch } from '../../db/batch'
import { customerDebtLedger, customers } from '../../db/schema/customers'
import { listDebtors } from '../customers'
import { createDebtPayment } from '../debt-payments'
import type { Actor } from '../deps'
import { cancelInvoice, cancelSaleReturn, createInvoice, createSaleReturn } from '../sales'
import { buildAdjustment, buildDebit, getDebtLedger } from '.'

const { deps, clock } = testDeps()

/** Cửa hàng có kho bán, một món đủ tồn và một Admin đang làm việc ở đó. */
async function openShop(name: string) {
  const storeId = await createStore({ code: `S${newUuid().slice(-8)}`, name })
  const warehouseId = await createWarehouse({ storeId, isDefaultForStore: true })
  const productId = await createProduct()
  await changeStock(productId, warehouseId, 100_000).run()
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
  clock.now += 1000
  shop = await openShop('Cửa hàng A')
  customerId = await createDebtor(10_000_000)
})

/** Bán chịu `count` món giá `price`. */
async function owe(price: number, { at = shop, count = 1, buyer = customerId } = {}) {
  clock.now += 1000
  const { invoice } = await createInvoice(deps, at.admin, {
    id: newUuid(),
    customerId: buyer,
    items: [{ productId: at.productId, quantity: count * 1000, unitPrice: price, discount: 0 }],
    discount: 0,
    paidCash: 0,
    paidTransfer: 0,
  })
  return invoice
}

async function pay(amount: number, at: Shop = shop) {
  clock.now += 1000
  const input = { id: newUuid(), customerId, amount, method: 'CASH' as const, note: '' }
  return (await createDebtPayment(deps, at.admin, input)).payment
}

async function adjust(amount: number) {
  clock.now += 1000
  await runBatch(
    db,
    buildAdjustment(db, {
      customerId,
      storeId: shop.storeId,
      amount,
      refId: newUuid(),
      createdBy: shop.admin.userId,
      now: clock.now,
      newId: newUuid,
    }),
  )
}

const ledger = (page = 1, pageSize = 50) => getDebtLedger(deps, shop.admin, customerId, { page, pageSize })

const debtorOf = async (id = customerId) =>
  (await listDebtors(deps, { limit: 200 })).items.find((row) => row.id === id)

describe('sổ công nợ của một khách', () => {
  it('R11: mỗi loại chứng từ một dòng, mới nhất trước, kèm số chứng từ và dư nợ sau', async () => {
    const first = await owe(100_000, { count: 2 })
    const payment = await pay(50_000)
    clock.now += 1000
    const { saleReturn } = await createSaleReturn(deps, shop.admin, first.id, {
      id: newUuid(),
      items: [{ productId: shop.productId, quantity: 1000 }],
      refundMethod: 'CASH',
    })
    clock.now += 1000
    await cancelSaleReturn(deps, shop.admin, saleReturn.id, { reason: 'Nhầm' })
    const second = await owe(30_000)
    clock.now += 1000
    await cancelInvoice(deps, shop.admin, second.id, { reason: 'Nhầm' })
    await adjust(-10_000)

    const { items, total } = await ledger()

    expect(total).toBe(7)
    expect(items.map((row) => [row.kind, row.docNo, row.amount, row.balanceAfter])).toEqual([
      ['ADJUSTMENT', null, -10_000, 140_000],
      ['SALE_CANCEL', second.invoiceNo, -30_000, 150_000],
      ['SALE', second.invoiceNo, 30_000, 180_000],
      ['RETURN_CANCEL', saleReturn.docNo, 100_000, 150_000],
      ['RETURN', saleReturn.docNo, -100_000, 50_000],
      ['PAYMENT', payment.docNo, -50_000, 150_000],
      ['SALE', first.invoiceNo, 200_000, 200_000],
    ])
  })

  it('R5: bút toán đảo của một phiếu thu hiện là huỷ phiếu thu, giữ số phiếu', async () => {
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

    expect((await ledger()).items[0]).toMatchObject({
      kind: 'PAYMENT_CANCEL',
      docNo: payment.docNo,
      amount: 40_000,
      balanceAfter: 100_000,
    })
  })

  it('R11: số liệu khớp `customer_debt_ledger` và dư nợ của khách', async () => {
    await owe(100_000)
    await pay(40_000)
    await owe(70_000)

    const { items } = await ledger()
    const stored = await db
      .select()
      .from(customerDebtLedger)
      .where(eq(customerDebtLedger.customerId, customerId))
    const customer = await db.select().from(customers).where(eq(customers.id, customerId)).get()

    expect(items.map((row) => row.id).sort()).toEqual(stored.map((row) => row.id).sort())
    expect(items.reduce((sum, row) => sum + row.amount, 0)).toBe(customer?.debtBalance)
    expect(items[0]?.balanceAfter).toBe(customer?.debtBalance)
  })

  it('R11: gồm bút toán ở mọi cửa hàng, ghi rõ nơi phát sinh và người lập', async () => {
    const other = await openShop('Cửa hàng B')
    await owe(100_000)
    await pay(40_000, other)

    const { items } = await ledger()

    expect(items.map((row) => [row.storeName, row.createdByName])).toEqual([
      ['Cửa hàng B', other.admin.fullName],
      ['Cửa hàng A', shop.admin.fullName],
    ])
  })

  it('hai bút toán cùng thời điểm giữ đúng thứ tự ghi', async () => {
    for (const amount of [1000, 2000, 3000]) {
      await runBatch(
        db,
        buildAdjustment(db, {
          customerId,
          storeId: shop.storeId,
          amount,
          refId: newUuid(),
          createdBy: shop.admin.userId,
          now: clock.now,
          newId: newUuid,
        }),
      )
    }

    expect((await ledger()).items.map((row) => row.balanceAfter)).toEqual([6000, 3000, 1000])
  })

  it('phân trang: trả tổng số dòng và đúng trang được hỏi', async () => {
    await adjust(1000)
    await adjust(2000)
    await adjust(3000)

    const second = await ledger(2, 2)

    expect(second).toMatchObject({ total: 3, page: 2, pageSize: 2 })
    expect(second.items.map((row) => row.amount)).toEqual([1000])
  })

  it('khách không tồn tại thì báo không tìm thấy', async () => {
    await expect(getDebtLedger(deps, shop.admin, newUuid(), { page: 1, pageSize: 50 })).rejects.toThrow(
      expect.objectContaining({ code: ErrorCode.NotFound }) as Error,
    )
  })
})

describe('danh sách khách đang nợ', () => {
  it('R11: chỉ gồm khách còn dư nợ, số dư bằng tổng sổ', async () => {
    const paidOff = await createDebtor()
    await owe(100_000)

    const { items } = await listDebtors(deps, { limit: 200 })

    expect(items.map((row) => row.id)).not.toContain(paidOff)
    expect((await debtorOf())?.debtBalance).toBe(100_000)
  })

  it('F8: chia phần chưa trả theo cửa hàng, kèm ngày của hoá đơn cũ nhất còn nợ', async () => {
    const other = await openShop('Cửa hàng B')
    const paid = await owe(100_000)
    const oldest = await owe(200_000)
    await owe(300_000)
    const elsewhere = await owe(50_000, { at: other })
    // Trả hết hoá đơn đầu và một phần hoá đơn thứ hai.
    await pay(paid.total + 20_000)

    expect((await debtorOf())?.openByStore).toEqual([
      { storeId: shop.storeId, storeName: 'Cửa hàng A', remaining: 480_000, oldestSoldAt: oldest.soldAt },
      { storeId: other.storeId, storeName: 'Cửa hàng B', remaining: 50_000, oldestSoldAt: elsewhere.soldAt },
    ])
  })

  it('F8: hàng trả làm giảm phần còn nợ; trả hết thì hoá đơn không còn tính tuổi', async () => {
    const returned = await owe(100_000)
    const kept = await owe(100_000, { count: 2 })
    for (const [invoice, quantity] of [
      [returned, 1000],
      [kept, 1000],
    ] as const) {
      clock.now += 1000
      await createSaleReturn(deps, shop.admin, invoice.id, {
        id: newUuid(),
        items: [{ productId: shop.productId, quantity }],
        refundMethod: 'CASH',
      })
    }

    expect((await debtorOf())?.openByStore).toMatchObject([{ remaining: 100_000, oldestSoldAt: kept.soldAt }])
  })

  it('R5: hoá đơn đã huỷ không còn tính', async () => {
    const cancelled = await owe(100_000)
    await cancelInvoice(deps, shop.admin, cancelled.id, { reason: 'Nhầm' })

    expect(await debtorOf()).toBeUndefined()
  })

  it('nợ điều chỉnh không gắn hoá đơn vẫn vào danh sách, không thuộc cửa hàng nào', async () => {
    await adjust(80_000)

    expect(await debtorOf()).toMatchObject({ debtBalance: 80_000, openByStore: [] })
  })

  it('phân trang bằng cursor đi hết danh sách, không trùng, không sót', async () => {
    const mine = [customerId, await createDebtor(10_000_000), await createDebtor(10_000_000)]
    for (const buyer of mine) await owe(1000, { buyer })

    const seen: string[] = []
    let cursor: string | undefined
    do {
      const page = await listDebtors(deps, { limit: 2, ...(cursor && { cursor }) })
      seen.push(...page.items.map((row) => row.id))
      cursor = page.nextCursor ?? undefined
    } while (cursor)

    expect(new Set(seen).size).toBe(seen.length)
    expect(seen).toEqual(expect.arrayContaining(mine))
  })
})
