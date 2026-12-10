import { DomainError, ErrorCode, newUuid } from '@kimhuyhoang/shared'
import { eq, sql } from 'drizzle-orm'
import { describe, expect, it } from 'vitest'
import { runBatch } from '../../db/batch'
import { customerDebtLedger, customers } from '../../db/schema/customers'
import { createStore, db } from '../../../test/factories/catalog'
import { createUser } from '../../../test/factories/users'
import { buildAdjustment, buildCredit, buildDebit } from '.'

const NOW = 1_800_000_000_000

async function createDebtor(): Promise<string> {
  const id = newUuid()
  await db.insert(customers).values({ id, code: `KH-${id.slice(-12)}`, name: 'Cô Ba', createdAt: NOW })
  return id
}

async function setup() {
  return {
    customerId: await createDebtor(),
    storeId: await createStore({ code: `S${newUuid().slice(-8)}` }),
    createdBy: (await createUser()).id,
  }
}

type Context = Awaited<ReturnType<typeof setup>>

const entry = (ctx: Context, amount: number, refId = newUuid()) => ({
  ...ctx,
  amount,
  refId,
  now: NOW,
  newId: () => newUuid(),
})

const debit = (ctx: Context, amount: number) => buildDebit(db, { ...entry(ctx, amount), refType: 'INVOICE' })

const credit = (ctx: Context, amount: number) =>
  buildCredit(db, { ...entry(ctx, amount), refType: 'PAYMENT' })

const adjust = (ctx: Context, amount: number) => buildAdjustment(db, entry(ctx, amount))

const balanceOf = async (customerId: string) =>
  (await db.select({ balance: customers.debtBalance }).from(customers).where(eq(customers.id, customerId)))[0]
    ?.balance

const ledgerSum = async (customerId: string) =>
  (
    await db
      .select({ total: sql<number>`COALESCE(SUM(${customerDebtLedger.amount}), 0)` })
      .from(customerDebtLedger)
      .where(eq(customerDebtLedger.customerId, customerId))
  )[0]?.total

const ledgerOf = (customerId: string) =>
  db
    .select({ amount: customerDebtLedger.amount, after: customerDebtLedger.balanceAfter })
    .from(customerDebtLedger)
    .where(eq(customerDebtLedger.customerId, customerId))
    .orderBy(sql`rowid`)

describe('sổ công nợ', () => {
  it('R11: ghi nợ cộng, thu nợ trừ, sổ ghi dư nợ sau mỗi dòng', async () => {
    const ctx = await setup()

    await runBatch(db, debit(ctx, 500_000))
    await runBatch(db, credit(ctx, 200_000))

    expect(await balanceOf(ctx.customerId)).toBe(300_000)
    expect(await ledgerOf(ctx.customerId)).toEqual([
      { amount: 500_000, after: 500_000 },
      { amount: -200_000, after: 300_000 },
    ])
  })

  it('R11: debt_balance luôn bằng tổng amount trong sổ qua ghi nợ, thu nợ và điều chỉnh', async () => {
    const ctx = await setup()
    const operations = [
      () => debit(ctx, 1_000_000),
      () => credit(ctx, 300_000),
      () => adjust(ctx, -50_000),
      () => debit(ctx, 120_000),
      () => adjust(ctx, 5000),
      () => credit(ctx, 800_000),
    ]

    for (const operation of operations) {
      await runBatch(db, operation())
      expect(await balanceOf(ctx.customerId)).toBe(await ledgerSum(ctx.customerId))
    }

    expect((await ledgerOf(ctx.customerId)).map((row) => row.after)).toEqual([
      1_000_000, 700_000, 650_000, 770_000, 775_000, -25_000,
    ])
  })

  it('R11: nhiều bút toán trong cùng một batch vẫn tính đúng dư nợ sau, không lẫn khách khác', async () => {
    const ctx = await setup()
    const other = { ...ctx, customerId: await createDebtor() }

    await runBatch(db, [...debit(ctx, 90_000), ...debit(other, 10_000), ...credit(ctx, 40_000)])

    expect(await ledgerOf(ctx.customerId)).toEqual([
      { amount: 90_000, after: 90_000 },
      { amount: -40_000, after: 50_000 },
    ])
    expect(await balanceOf(ctx.customerId)).toBe(50_000)
    expect(await balanceOf(other.customerId)).toBe(10_000)
  })

  it('R11: nợ gắn với khách, ghi ở cửa hàng này trả ở cửa hàng khác', async () => {
    const ctx = await setup()
    const otherStore = await createStore({ code: `S${newUuid().slice(-8)}` })

    await runBatch(db, debit(ctx, 70_000))
    await runBatch(db, credit({ ...ctx, storeId: otherStore }, 70_000))

    expect(await balanceOf(ctx.customerId)).toBe(0)
    expect(await ledgerSum(ctx.customerId)).toBe(0)
  })

  it('R11: sổ ghi cửa hàng, loại và mã chứng từ, người tạo, thời điểm', async () => {
    const ctx = await setup()
    const refId = newUuid()

    await runBatch(db, buildAdjustment(db, entry(ctx, -1000, refId)))

    const [row] = await db.select().from(customerDebtLedger).where(eq(customerDebtLedger.refId, refId))
    expect(row).toMatchObject({ ...ctx, amount: -1000, refType: 'ADJUSTMENT', createdAt: NOW })
  })

  it('R5, R11: bút toán đảo giữ loại chứng từ gốc (huỷ hoá đơn, huỷ phiếu thu)', async () => {
    const ctx = await setup()
    const invoiceId = newUuid()
    const paymentId = newUuid()

    await runBatch(db, buildDebit(db, { ...entry(ctx, 60_000, invoiceId), refType: 'INVOICE' }))
    await runBatch(db, buildCredit(db, { ...entry(ctx, 60_000, invoiceId), refType: 'INVOICE' }))
    await runBatch(db, buildCredit(db, { ...entry(ctx, 5000, paymentId), refType: 'PAYMENT' }))
    await runBatch(db, buildDebit(db, { ...entry(ctx, 5000, paymentId), refType: 'PAYMENT' }))

    expect(await balanceOf(ctx.customerId)).toBe(0)
    expect((await ledgerOf(ctx.customerId)).map((row) => row.amount)).toEqual([60_000, -60_000, -5000, 5000])
  })

  it('R4, R11: ghi đồng thời cho cùng một khách không mất bút toán nào', async () => {
    const ctx = await setup()

    await Promise.all([1000, 2000, 3000, 4000].map((amount) => runBatch(db, debit(ctx, amount))))

    expect(await balanceOf(ctx.customerId)).toBe(10_000)
    const rows = await ledgerOf(ctx.customerId)
    expect(rows.map((row) => row.after - row.amount)).toEqual([
      0,
      ...rows.slice(0, -1).map((row) => row.after),
    ])
  })

  it('R2: một câu trong batch lỗi thì dư nợ và sổ không đổi', async () => {
    const ctx = await setup()
    const missing = { ...ctx, customerId: newUuid() }

    // Khách không tồn tại: subquery dư nợ sau trả NULL; service gọi map được đúng chuỗi lỗi này.
    const failing = runBatch(db, [...debit(ctx, 25_000), ...debit(missing, 1)], {
      'NOT NULL constraint failed: customer_debt_ledger.balance_after': () =>
        new DomainError(ErrorCode.NotFound, 'Không tìm thấy khách hàng'),
    })

    await expect(failing).rejects.toMatchObject({ code: ErrorCode.NotFound })
    expect(await balanceOf(ctx.customerId)).toBe(0)
    expect(await ledgerOf(ctx.customerId)).toEqual([])
  })

  it('R9: ghi nợ và thu nợ chỉ nhận số tiền nguyên dương', async () => {
    const ctx = await setup()

    for (const amount of [0, -1, 1.5, Number.NaN, Number.MAX_SAFE_INTEGER + 1]) {
      for (const build of [debit, credit]) {
        expect(() => build(ctx, amount)).toThrow(DomainError)
      }
    }
  })

  it('R9: điều chỉnh nhận số nguyên khác 0, cả âm lẫn dương', async () => {
    const ctx = await setup()

    for (const amount of [0, 1.5, Number.NaN, Number.MAX_SAFE_INTEGER + 1]) {
      expect(() => adjust(ctx, amount)).toThrow(expect.objectContaining({ code: ErrorCode.ValidationError }))
    }
    await runBatch(db, adjust(ctx, 1))
    await runBatch(db, adjust(ctx, -3))

    expect(await balanceOf(ctx.customerId)).toBe(-2)
  })
})
