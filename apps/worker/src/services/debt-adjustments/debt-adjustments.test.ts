import { type CreateDebtAdjustmentInput, ErrorCode, newUuid } from '@kimhuyhoang/shared'
import { eq } from 'drizzle-orm'
import { beforeEach, describe, expect, it } from 'vitest'
import { changeStock, createProduct, createStore, createWarehouse, db } from '../../../test/factories/catalog'
import { createDebtor } from '../../../test/factories/customers'
import { createUser, testDeps } from '../../../test/factories/users'
import { customerDebtLedger, customers, debtAdjustments } from '../../db/schema/customers'
import { auditLogs } from '../../db/schema/documents'
import { debtAdjustmentAllocations } from '../../db/schema/sales'
import { listDebtors } from '../customers'
import { getDebtLedger } from '../debt'
import { createDebtPayment, getCustomerOpenDebt } from '../debt-payments'
import type { Actor } from '../deps'
import { cancelInvoice, cancelSaleReturn, createInvoice, createSaleReturn } from '../sales'
import { createDebtAdjustment } from '.'

const { deps, clock } = testDeps()

let storeId: string
let productId: string
let admin: Actor
let customerId: string

beforeEach(async () => {
  clock.now += 1000
  storeId = await createStore({ code: `S${newUuid().slice(-8)}` })
  const warehouseId = await createWarehouse({ storeId, isDefaultForStore: true })
  productId = await createProduct()
  await changeStock(productId, warehouseId, 100_000).run()
  const user = await createUser({ role: 'ADMIN' })
  admin = {
    userId: user.id,
    username: user.username,
    fullName: user.fullName,
    role: 'ADMIN',
    sessionId: '',
    currentStoreId: storeId,
  }
  customerId = await createDebtor()
})

/** Bán chịu toàn bộ; mỗi lần gọi là một hoá đơn mới hơn hoá đơn trước. */
async function owe(amount: number) {
  clock.now += 1000
  const { invoice } = await createInvoice(deps, admin, {
    id: newUuid(),
    customerId,
    items: [{ productId, quantity: 1000, unitPrice: amount, discount: 0 }],
    discount: 0,
    paidCash: 0,
    paidTransfer: 0,
  })
  return invoice
}

const input = (values: Partial<CreateDebtAdjustmentInput> = {}): CreateDebtAdjustmentInput => ({
  id: newUuid(),
  customerId,
  direction: 'DECREASE',
  amount: 100_000,
  reason: 'Xoá nợ khó đòi',
  ...values,
})

async function adjust(values: Partial<CreateDebtAdjustmentInput> = {}) {
  clock.now += 1000
  return createDebtAdjustment(deps, admin, input(values))
}

const pay = (amount: number, invoiceIds?: string[]) => {
  clock.now += 1000
  return createDebtPayment(deps, admin, {
    id: newUuid(),
    customerId,
    amount,
    method: 'CASH',
    note: '',
    ...(invoiceIds && { invoiceIds }),
  })
}

const balanceOf = async () =>
  (await db.select().from(customers).where(eq(customers.id, customerId)).get())?.debtBalance

const ledger = () => db.select().from(customerDebtLedger).where(eq(customerDebtLedger.customerId, customerId))

const adjustmentsOfCustomer = () =>
  db.select().from(debtAdjustments).where(eq(debtAdjustments.customerId, customerId))

const remaining = async () =>
  (await getCustomerOpenDebt(deps, customerId)).invoices.map((row) => [row.id, row.remaining])

const failsWith = (code: ErrorCode) => expect.objectContaining({ code }) as Error

describe('điều chỉnh giảm nợ', () => {
  it('R11: giảm dư nợ, ghi một dòng sổ ở cửa hàng đang làm việc, dư nợ bằng tổng sổ', async () => {
    await owe(500_000)

    const { adjustment, replayed } = await adjust({ amount: 200_000 })

    expect(replayed).toBe(false)
    expect(adjustment).toMatchObject({ customerId, amount: -200_000, reason: 'Xoá nợ khó đòi' })
    expect(await balanceOf()).toBe(300_000)
    const rows = await ledger()
    expect(rows.reduce((sum, row) => sum + row.amount, 0)).toBe(300_000)
    expect(rows.filter((row) => row.refId === adjustment.id)).toMatchObject([
      { amount: -200_000, balanceAfter: 300_000, refType: 'ADJUSTMENT', storeId },
    ])
  })

  it('F8: trừ vào hoá đơn nợ cũ nhất trước', async () => {
    const older = await owe(100_000)
    const newer = await owe(80_000)

    await adjust({ amount: 130_000 })

    expect(await remaining()).toEqual([[newer.id, 50_000]])
    const rows = await db.select().from(debtAdjustmentAllocations)
    expect(rows.filter((row) => row.invoiceId === older.id)).toMatchObject([{ amount: 100_000 }])
  })

  it('F8: xoá hết nợ rồi mua chịu tiếp thì chỉ còn hoá đơn mới trong tuổi nợ', async () => {
    await owe(500_000)
    await adjust({ amount: 500_000 })

    const invoice = await owe(200_000)

    expect(await remaining()).toEqual([[invoice.id, 200_000]])
    const debtor = (await listDebtors(deps, { limit: 200 })).items.find((row) => row.id === customerId)
    expect(debtor).toMatchObject({ debtBalance: 200_000, openByStore: [{ remaining: 200_000 }] })
  })

  it('F8: phần đã điều chỉnh không thu được vào hoá đơn đó nữa', async () => {
    const invoice = await owe(100_000)
    await adjust({ amount: 60_000 })
    // Dư nợ đủ lớn để chỉ phần còn nợ của hoá đơn chặn được.
    await adjust({ direction: 'INCREASE', amount: 500_000 })

    await expect(pay(40_001, [invoice.id])).rejects.toThrow(failsWith(ErrorCode.DebtPaymentExceeded))
  })

  it('F8: sau phiếu thu và lần giảm trước chỉ trừ vào phần còn lại, không trừ chồng', async () => {
    const older = await owe(100_000)
    const newer = await owe(80_000)
    await pay(30_000)
    await adjust({ amount: 50_000 })

    await adjust({ amount: 40_000 })

    expect(await remaining()).toEqual([[newer.id, 60_000]])
    const rows = await db.select().from(debtAdjustmentAllocations)
    const onOlder = rows.filter((row) => row.invoiceId === older.id).map((row) => row.amount)
    expect(onOlder.sort((a, b) => a - b)).toEqual([20_000, 50_000])
  })

  it('F8: trừ nợ không gắn hoá đơn trước, phần dư mới trừ vào hoá đơn', async () => {
    const invoice = await owe(100_000)
    await adjust({ direction: 'INCREASE', amount: 50_000 })

    const { adjustment } = await adjust({ amount: 120_000 })

    expect(await balanceOf()).toBe(30_000)
    expect(await remaining()).toEqual([[invoice.id, 30_000]])
    const rows = await db
      .select()
      .from(debtAdjustmentAllocations)
      .where(eq(debtAdjustmentAllocations.adjustmentId, adjustment.id))
    expect(rows).toMatchObject([{ invoiceId: invoice.id, amount: 70_000 }])
  })

  it('F8: tăng nhầm rồi giảm lại đúng số đó thì hoá đơn không bị đụng tới và vẫn huỷ được', async () => {
    const invoice = await owe(100_000)
    await adjust({ direction: 'INCREASE', amount: 500_000 })

    await adjust({ amount: 500_000, reason: 'Sửa phiếu tăng nhầm' })

    expect(await remaining()).toEqual([[invoice.id, 100_000]])
    await cancelInvoice(deps, admin, invoice.id, { reason: 'Nhầm' })
    expect(await balanceOf()).toBe(0)
  })

  it('R11: trả hàng sau khi giảm một phần chỉ trừ nợ phần còn lại; huỷ phiếu trả thì trở lại', async () => {
    const invoice = await owe(100_000)
    await adjust({ amount: 60_000 })

    clock.now += 1000
    const { saleReturn } = await createSaleReturn(deps, admin, invoice.id, {
      id: newUuid(),
      items: [{ productId, quantity: 1000 }],
      refundMethod: 'CASH',
    })

    expect(saleReturn).toMatchObject({ debtAmount: 40_000, paidCash: 60_000 })
    expect(await balanceOf()).toBe(0)
    expect(await remaining()).toEqual([])
    clock.now += 1000
    await cancelSaleReturn(deps, admin, saleReturn.id, { reason: 'Nhầm' })
    expect(await balanceOf()).toBe(40_000)
    expect(await remaining()).toEqual([[invoice.id, 40_000]])
  })

  it('R2: giảm vượt dư nợ thì bị chặn và không lưu gì', async () => {
    const invoice = await owe(100_000)

    await expect(adjust({ amount: 100_001 })).rejects.toThrow(failsWith(ErrorCode.DebtAdjustmentExceeded))

    expect(await balanceOf()).toBe(100_000)
    expect(await ledger()).toHaveLength(1)
    expect(await adjustmentsOfCustomer()).toEqual([])
    expect(await remaining()).toEqual([[invoice.id, 100_000]])
  })

  it('R4: hai phiếu giảm gửi cùng lúc không làm dư nợ âm', async () => {
    await owe(100_000)

    const results = await Promise.allSettled([
      createDebtAdjustment(deps, admin, input({ amount: 80_000 })),
      createDebtAdjustment(deps, admin, input({ amount: 80_000 })),
    ])

    expect(results.map((result) => result.status).sort()).toEqual(['fulfilled', 'rejected'])
    expect(await balanceOf()).toBe(20_000)
    expect(await adjustmentsOfCustomer()).toHaveLength(1)
  })
})

describe('điều chỉnh tăng nợ', () => {
  it('R11: tăng dư nợ, được vượt hạn mức, không đụng hoá đơn nào', async () => {
    const invoice = await owe(100_000)

    const { adjustment } = await adjust({ direction: 'INCREASE', amount: 5_000_000 })

    expect(adjustment.amount).toBe(5_000_000)
    expect(await balanceOf()).toBe(5_100_000)
    expect(await remaining()).toEqual([[invoice.id, 100_000]])
  })
})

describe('lưu phiếu', () => {
  it('R5: ghi audit_logs người điều chỉnh, lý do và số tiền', async () => {
    await owe(100_000)

    const { adjustment } = await adjust({ amount: 30_000, reason: 'Tính nhầm' })

    const logs = await db.select().from(auditLogs).where(eq(auditLogs.entityId, adjustment.id))
    expect(logs).toMatchObject([{ action: 'debt.adjust', actorId: admin.userId, reason: 'Tính nhầm' }])
    expect(JSON.parse(logs[0]?.payload ?? '')).toEqual({ customerId, amount: -30_000 })
  })

  it('F8: sổ công nợ hiện lý do của dòng điều chỉnh', async () => {
    await owe(100_000)
    await adjust({ amount: 30_000, reason: 'Tính nhầm' })

    const { items } = await getDebtLedger(deps, admin, customerId, { page: 1, pageSize: 50 })

    expect(items.map((row) => [row.kind, row.reason])).toEqual([
      ['ADJUSTMENT', 'Tính nhầm'],
      ['SALE', null],
    ])
  })

  it('R13: gửi lại cùng ID trả phiếu đã lưu, không trừ hai lần', async () => {
    await owe(100_000)
    const same = input({ amount: 100_000 })

    const first = await createDebtAdjustment(deps, admin, same)
    const second = await createDebtAdjustment(deps, admin, same)

    expect(second).toEqual({ adjustment: first.adjustment, replayed: true })
    expect(await balanceOf()).toBe(0)
    expect(await adjustmentsOfCustomer()).toHaveLength(1)
  })

  it('R13: hai lần gửi cùng ID chạy cùng lúc chỉ lưu một phiếu', async () => {
    await owe(100_000)
    const same = input({ amount: 40_000 })

    const results = await Promise.all([
      createDebtAdjustment(deps, admin, same),
      createDebtAdjustment(deps, admin, same),
    ])

    expect(results.map((result) => result.replayed).sort()).toEqual([false, true])
    expect(await balanceOf()).toBe(60_000)
  })

  it('khách không tồn tại thì báo không tìm thấy', async () => {
    await expect(adjust({ customerId: newUuid(), direction: 'INCREASE' })).rejects.toThrow(
      failsWith(ErrorCode.NotFound),
    )
  })

  it('R12: nhân viên không điều chỉnh được, kể cả khi gọi thẳng service', async () => {
    const staff: Actor = { ...admin, role: 'USER' }

    await expect(createDebtAdjustment(deps, staff, input({ direction: 'INCREASE' }))).rejects.toThrow(
      failsWith(ErrorCode.Forbidden),
    )

    expect(await adjustmentsOfCustomer()).toEqual([])
  })

  it('R12: chưa chọn cửa hàng thì không điều chỉnh được', async () => {
    const nowhere = { ...admin, currentStoreId: null }

    await expect(createDebtAdjustment(deps, nowhere, input())).rejects.toThrow(failsWith(ErrorCode.Forbidden))
  })

  it.each([
    'UPDATE debt_adjustments SET amount = 1',
    'DELETE FROM debt_adjustments',
    'UPDATE debt_adjustment_allocations SET amount = 1',
    'DELETE FROM debt_adjustment_allocations',
  ])('R5: phiếu đã lưu không sửa, không xoá được (%s)', async (statement) => {
    await owe(100_000)
    await adjust({ amount: 30_000 })

    await expect(db.$client.prepare(statement).run()).rejects.toThrow('DOCUMENT_COMPLETED')
  })

  it('R5: hoá đơn đã được điều chỉnh giảm thì không huỷ được; hoá đơn khác vẫn huỷ được', async () => {
    const touched = await owe(100_000)
    const untouched = await owe(50_000)
    await adjust({ amount: 30_000 })

    await expect(cancelInvoice(deps, admin, touched.id, { reason: 'Nhầm' })).rejects.toThrow(
      failsWith(ErrorCode.InvoiceHasAdjustments),
    )
    await cancelInvoice(deps, admin, untouched.id, { reason: 'Nhầm' })

    expect(await balanceOf()).toBe(70_000)
  })
})
