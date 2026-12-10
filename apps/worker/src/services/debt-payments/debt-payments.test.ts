import { type CreateDebtPaymentInput, ErrorCode, newUuid } from '@kimhuyhoang/shared'
import { eq } from 'drizzle-orm'
import { beforeEach, describe, expect, it } from 'vitest'
import { changeStock, createProduct, createStore, createWarehouse, db } from '../../../test/factories/catalog'
import { createDebtor } from '../../../test/factories/customers'
import { createUser, testDeps } from '../../../test/factories/users'
import { runBatch } from '../../db/batch'
import { customerDebtLedger, customers, debtPayments } from '../../db/schema/customers'
import { debtPaymentAllocations } from '../../db/schema/sales'
import { buildAdjustment } from '../debt'
import type { Actor } from '../deps'
import { cancelInvoice, createInvoice } from '../sales'
import { createDebtPayment, getCustomerOpenDebt, getDebtPaymentReceipt } from '.'

const { deps, clock } = testDeps()

interface Shop {
  storeId: string
  storeCode: string
  productId: string
  staff: Actor
  admin: Actor
}

const actorFor = async (role: 'ADMIN' | 'USER', storeId: string): Promise<Actor> => {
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

/** Cửa hàng có kho bán và một món đủ tồn. */
async function openShop(): Promise<Shop> {
  const storeCode = `S${newUuid().slice(-8)}`
  const storeId = await createStore({ code: storeCode })
  const warehouseId = await createWarehouse({ storeId, isDefaultForStore: true })
  const productId = await createProduct()
  await changeStock(productId, warehouseId, 100_000).run()
  return {
    storeId,
    storeCode,
    productId,
    staff: await actorFor('USER', storeId),
    admin: await actorFor('ADMIN', storeId),
  }
}

let shop: Shop
let customerId: string

beforeEach(async () => {
  clock.now += 1000
  shop = await openShop()
  customerId = await createDebtor()
})

/** Bán chịu toàn bộ; mỗi lần gọi là một hoá đơn mới hơn hoá đơn trước. */
async function owe(amount: number, at: Shop = shop) {
  clock.now += 1000
  const { invoice } = await createInvoice(deps, at.staff, {
    id: newUuid(),
    customerId,
    items: [{ productId: at.productId, quantity: 1000, unitPrice: amount, discount: 0 }],
    discount: 0,
    paidCash: 0,
    paidTransfer: 0,
  })
  return invoice
}

const input = (amount: number, values: Partial<CreateDebtPaymentInput> = {}): CreateDebtPaymentInput => ({
  id: newUuid(),
  customerId,
  amount,
  method: 'CASH',
  note: '',
  ...values,
})

const pay = async (amount: number, values: Partial<CreateDebtPaymentInput> = {}, actor = shop.staff) =>
  (await createDebtPayment(deps, actor, input(amount, values))).payment

const balanceOf = async () =>
  (await db.select().from(customers).where(eq(customers.id, customerId)).get())?.debtBalance

const ledger = () => db.select().from(customerDebtLedger).where(eq(customerDebtLedger.customerId, customerId))

const paymentsOfCustomer = () => db.select().from(debtPayments).where(eq(debtPayments.customerId, customerId))

const remaining = async () =>
  (await getCustomerOpenDebt(deps, customerId)).invoices.map((row) => [row.id, row.remaining])

const allocated = (payment: { allocations: { invoiceId: string; amount: number }[] }) =>
  payment.allocations.map((row) => [row.invoiceId, row.amount])

const failsWith = (code: ErrorCode) => expect.objectContaining({ code }) as Error

describe('lập phiếu thu nợ', () => {
  it('R11: khách nợ ở cửa hàng A trả ở cửa hàng B, dư nợ giảm đúng và bằng tổng sổ', async () => {
    await owe(500_000)
    const other = await openShop()

    const payment = await pay(200_000, { method: 'TRANSFER', note: 'Trả bớt' }, other.staff)

    expect(payment).toMatchObject({
      status: 'DONE',
      customerId,
      amount: 200_000,
      method: 'TRANSFER',
      note: 'Trả bớt',
      createdBy: other.staff.userId,
    })
    expect(await balanceOf()).toBe(300_000)
    const rows = await ledger()
    expect(rows.reduce((sum, row) => sum + row.amount, 0)).toBe(300_000)
    expect(rows.filter((row) => row.refId === payment.id)).toMatchObject([
      { amount: -200_000, balanceAfter: 300_000, refType: 'PAYMENT', storeId: other.storeId },
    ])
  })

  it('R8: số phiếu PT theo cửa hàng thu, tăng dần', async () => {
    await owe(500_000)

    const first = await pay(1000)
    const second = await pay(1000)

    expect([first.docNo, second.docNo]).toEqual([
      `PT-${shop.storeCode}-000001`,
      `PT-${shop.storeCode}-000002`,
    ])
  })

  it('thu đủ thì dư nợ về 0 và không còn hoá đơn nợ', async () => {
    await owe(100_000)
    await owe(50_000)

    await pay(150_000)

    expect(await balanceOf()).toBe(0)
    expect(await remaining()).toEqual([])
  })
})

describe('phân bổ vào hoá đơn', () => {
  it('F8: tự trừ hoá đơn nợ cũ nhất trước', async () => {
    const oldest = await owe(100_000)
    const middle = await owe(200_000)
    const newest = await owe(300_000)

    const payment = await pay(150_000)

    expect(allocated(payment)).toEqual([
      [oldest.id, 100_000],
      [middle.id, 50_000],
    ])
    expect(await remaining()).toEqual([
      [middle.id, 150_000],
      [newest.id, 300_000],
    ])
  })

  it('F8: lần thu sau trừ tiếp phần còn lại, không trừ trùng', async () => {
    const oldest = await owe(100_000)
    const newest = await owe(200_000)
    await pay(60_000)

    const payment = await pay(60_000)

    expect(allocated(payment)).toEqual([
      [oldest.id, 40_000],
      [newest.id, 20_000],
    ])
  })

  it('F8: chọn hoá đơn cụ thể thì chỉ trừ vào hoá đơn đó', async () => {
    const oldest = await owe(100_000)
    const chosen = await owe(200_000)

    const payment = await pay(150_000, { invoiceIds: [chosen.id] })

    expect(allocated(payment)).toEqual([[chosen.id, 150_000]])
    expect(await remaining()).toEqual([
      [oldest.id, 100_000],
      [chosen.id, 50_000],
    ])
  })

  it('F8, R2: thu quá phần còn nợ của hoá đơn đã chọn thì không lưu gì', async () => {
    await owe(100_000)
    const chosen = await owe(200_000)

    await expect(pay(200_001, { invoiceIds: [chosen.id] })).rejects.toThrow(
      failsWith(ErrorCode.DebtPaymentExceeded),
    )

    expect(await balanceOf()).toBe(300_000)
    expect(await paymentsOfCustomer()).toEqual([])
    expect(await ledger()).toHaveLength(2)
  })

  it('F8: không trừ được vào hoá đơn của khách khác', async () => {
    const mine = customerId
    await owe(100_000)
    customerId = await createDebtor()
    const theirs = await owe(100_000)
    customerId = mine

    await expect(pay(1000, { invoiceIds: [theirs.id] })).rejects.toThrow(
      failsWith(ErrorCode.DebtPaymentExceeded),
    )
  })

  it('F8: hoá đơn đã huỷ không được phân bổ', async () => {
    const cancelled = await owe(100_000)
    const kept = await owe(200_000)
    await cancelInvoice(deps, shop.admin, cancelled.id, { reason: 'Nhầm' })

    const payment = await pay(50_000)

    expect(allocated(payment)).toEqual([[kept.id, 50_000]])
  })

  it('R11: nợ không thuộc hoá đơn nào vẫn thu được, phần dư không phân bổ', async () => {
    const invoice = await owe(100_000)
    await runBatch(
      db,
      buildAdjustment(db, {
        customerId,
        storeId: shop.storeId,
        amount: 30_000,
        refId: newUuid(),
        createdBy: shop.admin.userId,
        now: clock.now,
        newId: deps.newId,
      }),
    )

    const payment = await pay(130_000)

    expect(allocated(payment)).toEqual([[invoice.id, 100_000]])
    expect(await balanceOf()).toBe(0)
  })
})

describe('không lập được', () => {
  it('F8, R2: thu vượt dư nợ thì không lưu gì, số phiếu không bị nhảy', async () => {
    await owe(100_000)

    await expect(pay(100_001)).rejects.toThrow(failsWith(ErrorCode.DebtPaymentExceeded))

    expect(await balanceOf()).toBe(100_000)
    expect(await paymentsOfCustomer()).toEqual([])
    expect(await ledger()).toHaveLength(1)
    expect((await pay(1000)).docNo).toBe(`PT-${shop.storeCode}-000001`)
  })

  it('R4: hai phiếu thu cùng lúc không thu vượt dư nợ', async () => {
    await owe(100_000)

    const results = await Promise.allSettled([pay(100_000), pay(100_000)])

    expect(results.map((result) => result.status).sort()).toEqual(['fulfilled', 'rejected'])
    expect(await balanceOf()).toBe(0)
    expect(await paymentsOfCustomer()).toHaveLength(1)
  })

  it('khách không tồn tại thì báo không tìm thấy', async () => {
    await expect(pay(1000, { customerId: newUuid() })).rejects.toThrow(failsWith(ErrorCode.NotFound))
  })

  it('R9: số tiền không nguyên bị từ chối', async () => {
    await owe(100_000)

    await expect(pay(1000.5)).rejects.toThrow()

    expect(await balanceOf()).toBe(100_000)
  })

  it('R12: chưa chọn cửa hàng thì bị từ chối', async () => {
    await owe(100_000)

    await expect(pay(1000, {}, { ...shop.staff, currentStoreId: null })).rejects.toThrow(
      failsWith(ErrorCode.Forbidden),
    )
  })
})

describe('chống thu trùng', () => {
  it('R13: gửi lại cùng ID trả phiếu đã lưu, chỉ trừ nợ một lần', async () => {
    await owe(100_000)
    const same = input(100_000)

    const first = await createDebtPayment(deps, shop.staff, same)
    const second = await createDebtPayment(deps, shop.staff, same)

    expect([first.replayed, second.replayed]).toEqual([false, true])
    expect(second.payment).toEqual(first.payment)
    expect(await balanceOf()).toBe(0)
  })

  it('R13, R4: hai lần gửi cùng lúc chỉ tạo một phiếu', async () => {
    await owe(100_000)
    const same = input(40_000)

    const [first, second] = await Promise.all([
      createDebtPayment(deps, shop.staff, same),
      createDebtPayment(deps, shop.staff, same),
    ])

    expect(second.payment).toEqual(first.payment)
    expect(await balanceOf()).toBe(60_000)
  })

  it('R13, R12: ID của phiếu ở cửa hàng khác không đọc được phiếu đó', async () => {
    await owe(100_000)
    const same = input(1000)
    await createDebtPayment(deps, shop.staff, same)
    const other = await openShop()

    await expect(createDebtPayment(deps, other.staff, same)).rejects.toThrow()

    expect(await balanceOf()).toBe(99_000)
  })
})

describe('R5: chứng từ đã lưu', () => {
  it('R5: phiếu thu và dòng phân bổ không sửa, không xoá được', async () => {
    await owe(100_000)
    const payment = await pay(1000)
    const ofPayment = eq(debtPaymentAllocations.paymentId, payment.id)

    await expect(
      db.update(debtPayments).set({ amount: 2000 }).where(eq(debtPayments.id, payment.id)),
    ).rejects.toThrow()
    await expect(db.update(debtPaymentAllocations).set({ amount: 2000 }).where(ofPayment)).rejects.toThrow()
    await expect(db.delete(debtPaymentAllocations).where(ofPayment)).rejects.toThrow()
  })

  it('R5, R2: hoá đơn đã được thu nợ thì không huỷ được', async () => {
    const invoice = await owe(100_000)
    await pay(1000)

    await expect(cancelInvoice(deps, shop.admin, invoice.id, { reason: 'Nhầm' })).rejects.toThrow(
      failsWith(ErrorCode.InvoiceHasPayments),
    )

    expect(await balanceOf()).toBe(99_000)
    expect(await remaining()).toEqual([[invoice.id, 99_000]])
  })

  it('R5: phiếu thu đã huỷ không còn tính: hoá đơn nợ lại đủ và huỷ được', async () => {
    const invoice = await owe(100_000)
    const payment = await pay(1000)
    // Chưa có chức năng huỷ phiếu thu: đổi trạng thái thẳng, đúng bước duy nhất trigger cho phép.
    await db
      .update(debtPayments)
      .set({ status: 'CANCELLED', cancelledBy: shop.admin.userId, cancelledAt: clock.now })
      .where(eq(debtPayments.id, payment.id))

    expect(await remaining()).toEqual([[invoice.id, 100_000]])
    await expect(cancelInvoice(deps, shop.admin, invoice.id, { reason: 'Nhầm' })).resolves.toMatchObject({
      status: 'CANCELLED',
    })
  })

  it('R4, R11: thu nợ cùng lúc với huỷ đúng hoá đơn đó, số dư vẫn bằng tổng sổ', async () => {
    const invoice = await owe(100_000)
    await owe(100_000)

    await Promise.allSettled([
      pay(100_000, { invoiceIds: [invoice.id] }),
      cancelInvoice(deps, shop.admin, invoice.id, { reason: 'Nhầm' }),
    ])

    // Chỉ một trong hai được: đằng nào dư nợ cũng còn đúng một hoá đơn.
    expect(await balanceOf()).toBe(100_000)
    expect((await ledger()).reduce((sum, row) => sum + row.amount, 0)).toBe(100_000)
  })

  it('R5: hoá đơn chưa được thu đồng nào của cùng khách vẫn huỷ được', async () => {
    await owe(100_000)
    const untouched = await owe(50_000)
    await pay(1000)

    await cancelInvoice(deps, shop.admin, untouched.id, { reason: 'Nhầm' })

    expect(await balanceOf()).toBe(99_000)
  })
})

describe('hoá đơn còn nợ', () => {
  it('R11: liệt kê hoá đơn của mọi cửa hàng, cũ nhất trước, kèm dư nợ', async () => {
    const first = await owe(100_000)
    const other = await openShop()
    const second = await owe(200_000, other)

    const open = await getCustomerOpenDebt(deps, customerId)

    expect(open.debtBalance).toBe(300_000)
    expect(open.invoices).toMatchObject([
      { id: first.id, invoiceNo: first.invoiceNo, debtAmount: 100_000, remaining: 100_000 },
      { id: second.id, debtAmount: 200_000, remaining: 200_000 },
    ])
  })

  it('khách không tồn tại thì báo không tìm thấy', async () => {
    await expect(getCustomerOpenDebt(deps, newUuid())).rejects.toThrow(failsWith(ErrorCode.NotFound))
  })
})

describe('in phiếu thu', () => {
  it('R11: in lại sau lần thu khác vẫn giữ nợ cũ, nợ mới lúc lập', async () => {
    await owe(100_000)
    const payment = await pay(30_000)
    clock.now += 1000
    await pay(20_000)

    const receipt = await getDebtPaymentReceipt(deps, shop.staff, payment.id)

    expect(receipt).toMatchObject({
      docNo: payment.docNo,
      amount: 30_000,
      collectorName: shop.staff.fullName,
      customer: { name: 'Chị Lan' },
      debt: { before: 100_000, after: 70_000 },
    })
  })

  it('R12: nhân viên không in được phiếu của người khác, Admin thì được', async () => {
    await owe(100_000)
    const payment = await pay(1000)
    const colleague = await actorFor('USER', shop.storeId)

    await expect(getDebtPaymentReceipt(deps, colleague, payment.id)).rejects.toThrow(
      failsWith(ErrorCode.NotFound),
    )
    await expect(getDebtPaymentReceipt(deps, shop.admin, payment.id)).resolves.toMatchObject({
      id: payment.id,
    })
  })
})
