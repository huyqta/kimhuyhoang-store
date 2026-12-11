import { type CreateInvoiceInput, type CreateSaleReturnInput, ErrorCode, newUuid } from '@kimhuyhoang/shared'
import { eq } from 'drizzle-orm'
import { beforeEach, describe, expect, it } from 'vitest'
import {
  changeStock,
  createProduct,
  createStore,
  createWarehouse,
  db,
  quantityOf,
} from '../../../test/factories/catalog'
import { createDebtor } from '../../../test/factories/customers'
import { createUser, testDeps } from '../../../test/factories/users'
import { products } from '../../db/schema/catalog'
import { customerDebtLedger, customers } from '../../db/schema/customers'
import { auditLogs } from '../../db/schema/documents'
import { stockMovements } from '../../db/schema/inventory'
import { invoiceItems, invoices } from '../../db/schema/sales'
import { warehouses } from '../../db/schema/stores'
import { createDebtPayment, getCustomerOpenDebt } from '../debt-payments'
import type { Actor, ServiceDeps } from '../deps'
import { getStockCard } from '../stock-history'
import {
  cancelInvoice,
  cancelSaleReturn,
  createInvoice,
  createSaleReturn,
  getReturnableInvoice,
  listInvoices,
} from '.'

const { deps } = testDeps()

let storeId: string
let warehouseId: string
let staff: Actor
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

beforeEach(async () => {
  storeId = await createStore({ code: `S${newUuid().slice(-8)}` })
  warehouseId = await createWarehouse({ storeId, isDefaultForStore: true })
  staff = await actorFor('USER')
  admin = await actorFor('ADMIN')
})

const withStock = async (quantity = 10_000, costPrice = 6000) => {
  const productId = await createProduct({ costPrice })
  await changeStock(productId, warehouseId, quantity).run()
  return productId
}

/** Bán `count` cái giá 10.000đ; mặc định khách lẻ trả đủ. */
async function sell(productId: string, count: number, values: Partial<CreateInvoiceInput> = {}) {
  const { invoice } = await createInvoice(deps, staff, {
    id: newUuid(),
    customerId: null,
    items: [{ productId, quantity: count * 1000, unitPrice: 10_000, discount: 0 }],
    discount: 0,
    paidCash: count * 10_000,
    paidTransfer: 0,
    ...values,
  })
  return invoice
}

const returnInput = (
  productId: string,
  count: number,
  values: Partial<CreateSaleReturnInput> = {},
): CreateSaleReturnInput => ({
  id: newUuid(),
  items: [{ productId, quantity: count * 1000 }],
  refundMethod: 'CASH',
  ...values,
})

const giveBack = async (invoiceId: string, productId: string, count: number, actor = staff) =>
  (await createSaleReturn(deps, actor, invoiceId, returnInput(productId, count))).saleReturn

const collect = (customerId: string, amount: number) =>
  createDebtPayment(deps, staff, { id: newUuid(), customerId, amount, method: 'CASH', note: '' })

const reason = 'Nhập nhầm số lượng'

const cancel = (returnId: string, actor = admin) => cancelSaleReturn(deps, actor, returnId, { reason })

const balanceOf = async (customerId: string) =>
  (await db.select().from(customers).where(eq(customers.id, customerId)).get())?.debtBalance

const ledgerOf = (customerId: string) =>
  db.select().from(customerDebtLedger).where(eq(customerDebtLedger.customerId, customerId))

const returnsOf = (invoiceId: string) =>
  db.select().from(invoices).where(eq(invoices.originalInvoiceId, invoiceId))

const failsWith = (code: ErrorCode) => expect.objectContaining({ code }) as Error

describe('trả hàng', () => {
  it('R1, R8: lập phiếu TH- gắn hoá đơn gốc và cộng lại tồn qua sổ kho', async () => {
    const productId = await withStock()
    const invoice = await sell(productId, 3)

    const saleReturn = await giveBack(invoice.id, productId, 2)

    expect(saleReturn).toMatchObject({ total: 20_000, paidCash: 20_000, paidTransfer: 0, debtAmount: 0 })
    expect(saleReturn.docNo).toMatch(/^TH-.+-000001$/)
    expect(await returnsOf(invoice.id)).toMatchObject([
      { type: 'RETURN', status: 'DONE', storeId, warehouseId, createdBy: staff.userId },
    ])
    expect(await quantityOf(productId, warehouseId)).toBe(9000)
    expect(
      await db.select().from(stockMovements).where(eq(stockMovements.refId, saleReturn.id)),
    ).toMatchObject([{ quantityChange: 2000, quantityAfter: 9000, refType: 'INVOICE' }])
  })

  it('R6: dòng trả giữ giá vốn lúc bán và không đổi giá vốn hiện tại', async () => {
    const productId = await withStock()
    const invoice = await sell(productId, 1)
    await db.update(products).set({ costPrice: 7000 }).where(eq(products.id, productId))

    const saleReturn = await giveBack(invoice.id, productId, 1)

    expect(
      await db.select().from(invoiceItems).where(eq(invoiceItems.invoiceId, saleReturn.id)),
    ).toMatchObject([{ costPrice: 6000, quantity: 1000, lineTotal: 10_000 }])
    const product = await db.select().from(products).where(eq(products.id, productId)).get()
    expect(product?.costPrice).toBe(7000)
  })

  it('chuyển khoản lại thì ghi vào tiền chuyển khoản', async () => {
    const productId = await withStock()
    const invoice = await sell(productId, 1)

    const { saleReturn } = await createSaleReturn(
      deps,
      staff,
      invoice.id,
      returnInput(productId, 1, { refundMethod: 'TRANSFER' }),
    )

    expect(saleReturn).toMatchObject({ paidCash: 0, paidTransfer: 10_000 })
  })

  it('R9: đơn có giảm giá, trả hai lần cho hết thì hoàn đúng tổng hoá đơn', async () => {
    const productId = await withStock()
    const invoice = await sell(productId, 3, { discount: 1000, paidCash: 29_000 })

    const first = await giveBack(invoice.id, productId, 1)
    const second = await giveBack(invoice.id, productId, 2)

    expect(first.total + second.total).toBe(29_000)
  })

  it('thẻ kho phân biệt dòng trả hàng với dòng bán', async () => {
    const productId = await withStock()
    const invoice = await sell(productId, 1)
    const saleReturn = await giveBack(invoice.id, productId, 1)

    const card = await getStockCard(deps, admin, { productId, warehouseId, limit: 10 })

    expect(card.items.map((row) => [row.refId, row.isReturn, row.isReversal])).toEqual([
      [saleReturn.id, true, false],
      [invoice.id, false, false],
    ])
  })

  it('phiếu trả không hiện trong lịch sử bán hàng', async () => {
    const productId = await withStock()
    const invoice = await sell(productId, 1)
    await giveBack(invoice.id, productId, 1)

    const list = await listInvoices(deps, admin, { page: 1, pageSize: 10, sort: 'soldAt', order: 'desc' })

    expect(list.items.map((row) => row.id)).toEqual([invoice.id])
  })
})

describe('công nợ', () => {
  it('R11: trả hàng cho hoá đơn ghi nợ làm giảm đúng dư nợ, không hoàn tiền', async () => {
    const productId = await withStock()
    const customerId = await createDebtor()
    const invoice = await sell(productId, 3, { customerId, paidCash: 0 })

    const saleReturn = await giveBack(invoice.id, productId, 1)

    expect(saleReturn).toMatchObject({ total: 10_000, debtAmount: 10_000, paidCash: 0 })
    expect(await balanceOf(customerId)).toBe(20_000)
    const ledger = await ledgerOf(customerId)
    expect(ledger.reduce((sum, row) => sum + row.amount, 0)).toBe(20_000)
    expect(ledger.find((row) => row.refId === saleReturn.id)).toMatchObject({
      amount: -10_000,
      balanceAfter: 20_000,
      refType: 'INVOICE',
    })
  })

  it('R11: trừ vào nợ của hoá đơn trước, phần dư mới hoàn tiền', async () => {
    const productId = await withStock()
    const customerId = await createDebtor()
    const invoice = await sell(productId, 3, { customerId, paidCash: 22_000 })

    const saleReturn = await giveBack(invoice.id, productId, 2)

    expect(saleReturn).toMatchObject({ total: 20_000, debtAmount: 8000, paidCash: 12_000 })
    expect(await balanceOf(customerId)).toBe(0)
  })

  it('R11: không trừ vào nợ của hoá đơn khác', async () => {
    const productId = await withStock()
    const customerId = await createDebtor()
    await sell(productId, 1, { customerId, paidCash: 0 })
    const paid = await sell(productId, 1, { customerId })

    const saleReturn = await giveBack(paid.id, productId, 1)

    expect(saleReturn).toMatchObject({ debtAmount: 0, paidCash: 10_000 })
    expect(await balanceOf(customerId)).toBe(10_000)
  })

  it('R11: nợ đã thu một phần thì chỉ trừ phần còn nợ', async () => {
    const productId = await withStock()
    const customerId = await createDebtor()
    const invoice = await sell(productId, 3, { customerId, paidCash: 0 })
    await collect(customerId, 25_000)

    const saleReturn = await giveBack(invoice.id, productId, 1)

    expect(saleReturn).toMatchObject({ debtAmount: 5000, paidCash: 5000 })
    expect(await balanceOf(customerId)).toBe(0)
  })

  it('R11: các lần trả sau chỉ trừ phần nợ chưa được trả hàng bù', async () => {
    const productId = await withStock()
    const customerId = await createDebtor()
    const invoice = await sell(productId, 3, { customerId, paidCash: 15_000 })

    const first = await giveBack(invoice.id, productId, 1)
    const second = await giveBack(invoice.id, productId, 1)

    expect([first.debtAmount, second.debtAmount]).toEqual([10_000, 5000])
    expect(second.paidCash).toBe(5000)
    expect(await balanceOf(customerId)).toBe(0)
  })

  it('R11: dư nợ đã được giảm bằng điều chỉnh thì không để âm', async () => {
    const productId = await withStock()
    const customerId = await createDebtor()
    const invoice = await sell(productId, 1, { customerId, paidCash: 0 })
    await db.update(customers).set({ debtBalance: 4000 }).where(eq(customers.id, customerId))

    const saleReturn = await giveBack(invoice.id, productId, 1)

    expect(saleReturn).toMatchObject({ debtAmount: 4000, paidCash: 6000 })
    expect(await balanceOf(customerId)).toBe(0)
  })

  it('R11: phần đã trả hàng không còn trong danh sách nợ để thu', async () => {
    const productId = await withStock()
    const customerId = await createDebtor()
    const invoice = await sell(productId, 3, { customerId, paidCash: 0 })

    await giveBack(invoice.id, productId, 1)

    const debt = await getCustomerOpenDebt(deps, customerId)
    expect(debt.invoices).toMatchObject([{ id: invoice.id, remaining: 20_000 }])
    await expect(
      createDebtPayment(deps, staff, {
        id: newUuid(),
        customerId,
        amount: 25_000,
        method: 'CASH',
        note: '',
        invoiceIds: [invoice.id],
      }),
    ).rejects.toThrow(failsWith(ErrorCode.DebtPaymentExceeded))
  })
})

describe('còn trả được', () => {
  it('cho biết số đã trả, phần trừ được vào nợ và các phiếu trả', async () => {
    const productId = await withStock()
    const customerId = await createDebtor()
    const invoice = await sell(productId, 3, { customerId, paidCash: 5000 })
    const saleReturn = await giveBack(invoice.id, productId, 1)

    expect(await getReturnableInvoice(deps, staff, invoice.id)).toMatchObject({
      subtotal: 30_000,
      total: 30_000,
      returnedSubtotal: 10_000,
      debtReducible: 15_000,
      lines: [{ productId, quantity: 3000, returnedQuantity: 1000, lineTotal: 30_000 }],
      returns: [saleReturn],
    })
  })

  it('R12: nhân viên không xem được hoá đơn của người khác, Admin xem được', async () => {
    const invoice = await sell(await withStock(), 1)
    const colleague = await actorFor('USER')

    await expect(getReturnableInvoice(deps, colleague, invoice.id)).rejects.toThrow(
      failsWith(ErrorCode.NotFound),
    )
    await expect(getReturnableInvoice(deps, admin, invoice.id)).resolves.toBeDefined()
  })
})

describe('không trả được', () => {
  it('trả quá số đã mua trừ số đã trả', async () => {
    const productId = await withStock()
    const invoice = await sell(productId, 3)
    await giveBack(invoice.id, productId, 2)

    await expect(giveBack(invoice.id, productId, 2)).rejects.toThrow(
      failsWith(ErrorCode.ReturnQuantityExceeded),
    )

    expect(await returnsOf(invoice.id)).toHaveLength(1)
    expect(await quantityOf(productId, warehouseId)).toBe(9000)
  })

  it('hàng không có trên hoá đơn', async () => {
    const invoice = await sell(await withStock(), 1)

    await expect(giveBack(invoice.id, await withStock(), 1)).rejects.toThrow(
      failsWith(ErrorCode.ReturnQuantityExceeded),
    )
  })

  it('R5: hoá đơn đã huỷ', async () => {
    const productId = await withStock()
    const invoice = await sell(productId, 1)
    await cancelInvoice(deps, admin, invoice.id, { reason: 'Nhầm' })

    await expect(giveBack(invoice.id, productId, 1)).rejects.toThrow(failsWith(ErrorCode.DocumentCompleted))
  })

  it('R5, R2: hoá đơn đã có phiếu trả thì không huỷ được, không đổi gì', async () => {
    const productId = await withStock()
    const customerId = await createDebtor()
    const invoice = await sell(productId, 2, { customerId, paidCash: 0 })
    await giveBack(invoice.id, productId, 1)

    await expect(cancelInvoice(deps, admin, invoice.id, { reason: 'Nhầm' })).rejects.toThrow(
      failsWith(ErrorCode.InvoiceHasReturns),
    )

    expect(await quantityOf(productId, warehouseId)).toBe(9000)
    expect(await balanceOf(customerId)).toBe(10_000)
  })

  it('R12: nhân viên không trả được hoá đơn của người khác', async () => {
    const productId = await withStock()
    const invoice = await sell(productId, 1)

    await expect(giveBack(invoice.id, productId, 1, await actorFor('USER'))).rejects.toThrow(
      failsWith(ErrorCode.NotFound),
    )
    expect(await returnsOf(invoice.id)).toEqual([])
  })

  it('R12: Admin đang làm việc ở cửa hàng khác', async () => {
    const productId = await withStock()
    const invoice = await sell(productId, 1)
    const elsewhere = { ...admin, currentStoreId: await createStore() }

    await expect(giveBack(invoice.id, productId, 1, elsewhere)).rejects.toThrow(failsWith(ErrorCode.NotFound))
  })

  it('phiếu trả không phải hoá đơn để trả tiếp', async () => {
    const productId = await withStock()
    const invoice = await sell(productId, 1)
    const saleReturn = await giveBack(invoice.id, productId, 1)

    await expect(giveBack(saleReturn.id, productId, 1)).rejects.toThrow(failsWith(ErrorCode.NotFound))
  })
})

/** Chạy `action` ngay trước batch thứ `nth` của service: 1 là đọc trạng thái, 2 là ghi phiếu. */
function interrupted(nth: number, action: () => Promise<unknown>): ServiceDeps {
  let calls = 0
  const batch = async (statements: Parameters<typeof deps.db.batch>[0]) => {
    if (++calls === nth) await action()
    return deps.db.batch(statements)
  }
  const proxied = new Proxy(deps.db, {
    get: (target, property) => (property === 'batch' ? batch : (Reflect.get(target, property) as unknown)),
  })
  return { ...deps, db: proxied }
}

describe('hoá đơn đổi giữa lúc đọc và lúc ghi', () => {
  it.each<[string, (sale: { invoiceId: string; productId: string; customerId: string }) => Promise<unknown>]>(
    [
      ['được thu nợ', ({ customerId }) => collect(customerId, 15_000)],
      ['có phiếu trả khác', ({ invoiceId, productId }) => giveBack(invoiceId, productId, 1)],
      ['bị huỷ', ({ invoiceId }) => cancelInvoice(deps, admin, invoiceId, { reason: 'Nhầm' })],
    ],
  )('R4, R2: hoá đơn vừa %s thì không lưu gì', async (_, change) => {
    const productId = await withStock()
    const customerId = await createDebtor()
    const invoice = await sell(productId, 2, { customerId, paidCash: 0 })
    const input = returnInput(productId, 1)
    let after: unknown
    const snapshot = async () => ({
      stock: await quantityOf(productId, warehouseId),
      balance: await balanceOf(customerId),
    })
    const racing = interrupted(2, async () => {
      await change({ invoiceId: invoice.id, productId, customerId })
      after = await snapshot()
    })

    await expect(createSaleReturn(racing, staff, invoice.id, input)).rejects.toThrow(
      failsWith(ErrorCode.InvoiceChanged),
    )

    expect(await snapshot()).toEqual(after)
    expect((await returnsOf(invoice.id)).map((row) => row.id)).not.toContain(input.id)
  })

  it('R13: lần gửi trước lưu xong giữa chừng thì lần sau nhận phiếu đã lưu, không báo lỗi', async () => {
    const productId = await withStock()
    const invoice = await sell(productId, 1)
    const input = returnInput(productId, 1)
    const racing = interrupted(1, () => createSaleReturn(deps, staff, invoice.id, input))

    const result = await createSaleReturn(racing, staff, invoice.id, input)

    expect(result).toMatchObject({ replayed: true, saleReturn: { id: input.id } })
    expect(await quantityOf(productId, warehouseId)).toBe(10_000)
  })
})

describe('đồng thời và gửi lại', () => {
  it('R13: gửi lại cùng ID trả phiếu đã lưu, không cộng tồn hay trừ nợ lần nữa', async () => {
    const productId = await withStock()
    const customerId = await createDebtor()
    const invoice = await sell(productId, 1, { customerId, paidCash: 0 })
    const input = returnInput(productId, 1)

    const first = await createSaleReturn(deps, staff, invoice.id, input)
    const again = await createSaleReturn(deps, staff, invoice.id, input)

    expect(again).toEqual({ saleReturn: first.saleReturn, replayed: true })
    expect(await quantityOf(productId, warehouseId)).toBe(10_000)
    expect(await balanceOf(customerId)).toBe(0)
  })

  it('R13: hai request cùng ID cùng lúc chỉ tạo một phiếu', async () => {
    const productId = await withStock()
    const invoice = await sell(productId, 2)
    const input = returnInput(productId, 1)

    const results = await Promise.all([
      createSaleReturn(deps, staff, invoice.id, input),
      createSaleReturn(deps, staff, invoice.id, input),
    ])

    expect(results.map((result) => result.replayed).sort()).toEqual([false, true])
    expect(await returnsOf(invoice.id)).toHaveLength(1)
    expect(await quantityOf(productId, warehouseId)).toBe(9000)
  })

  it('R4, R2: hai người cùng trả món cuối thì chỉ một phiếu được lưu', async () => {
    const productId = await withStock()
    const customerId = await createDebtor()
    const invoice = await sell(productId, 1, { customerId, paidCash: 0 })

    const results = await Promise.allSettled([
      giveBack(invoice.id, productId, 1),
      giveBack(invoice.id, productId, 1, admin),
    ])

    expect(results.map((result) => result.status).sort()).toEqual(['fulfilled', 'rejected'])
    expect(await returnsOf(invoice.id)).toHaveLength(1)
    expect(await quantityOf(productId, warehouseId)).toBe(10_000)
    expect(await balanceOf(customerId)).toBe(0)
    expect(await ledgerOf(customerId)).toHaveLength(2)
  })

  it('R4: trả hàng và huỷ hoá đơn cùng lúc thì chỉ một việc được', async () => {
    const productId = await withStock()
    const invoice = await sell(productId, 1)

    const results = await Promise.allSettled([
      giveBack(invoice.id, productId, 1),
      cancelInvoice(deps, admin, invoice.id, { reason: 'Nhầm' }),
    ])

    expect(results.map((result) => result.status).sort()).toEqual(['fulfilled', 'rejected'])
    expect(await quantityOf(productId, warehouseId)).toBe(10_000)
  })

  it('R4, R11: trả hàng và thu nợ cùng lúc không trừ một khoản nợ hai lần', async () => {
    const productId = await withStock()
    const customerId = await createDebtor()
    const invoice = await sell(productId, 1, { customerId, paidCash: 0 })

    await Promise.allSettled([giveBack(invoice.id, productId, 1), collect(customerId, 10_000)])

    const ledger = await ledgerOf(customerId)
    expect(await balanceOf(customerId)).toBe(ledger.reduce((sum, row) => sum + row.amount, 0))
    expect(await balanceOf(customerId)).toBeGreaterThanOrEqual(0)
  })
})

describe('huỷ phiếu trả', () => {
  it('R1, R11, R5: tồn và dư nợ trở về như trước khi trả, sổ ghi thêm bút toán đảo', async () => {
    const productId = await withStock()
    const customerId = await createDebtor()
    const invoice = await sell(productId, 3, { customerId, paidCash: 5000 })
    const saleReturn = await giveBack(invoice.id, productId, 3)

    const cancelled = await cancel(saleReturn.id)

    expect(cancelled).toMatchObject({ id: saleReturn.id, docNo: saleReturn.docNo, status: 'CANCELLED' })
    expect(await quantityOf(productId, warehouseId)).toBe(7000)
    expect(await balanceOf(customerId)).toBe(25_000)
    const ledger = await ledgerOf(customerId)
    expect(ledger.reduce((sum, row) => sum + row.amount, 0)).toBe(25_000)
    expect(ledger.filter((row) => row.refId === saleReturn.id).map((row) => row.amount)).toEqual([
      -25_000, 25_000,
    ])
    const card = await getStockCard(deps, admin, { productId, warehouseId, limit: 1 })
    expect(card.items).toMatchObject([{ quantityChange: -3000, isReturn: true, isReversal: true }])
  })

  it('R5: ghi người huỷ và lý do vào audit_logs', async () => {
    const productId = await withStock()
    const saleReturn = await giveBack((await sell(productId, 1)).id, productId, 1)

    await cancel(saleReturn.id)

    expect(await db.select().from(auditLogs).where(eq(auditLogs.entityId, saleReturn.id))).toMatchObject([
      { action: 'sale-return.cancel', actorId: admin.userId, reason },
    ])
  })

  it('số đã huỷ trả lại được lần nữa; phiếu đã huỷ vẫn nằm trong danh sách', async () => {
    const productId = await withStock()
    const invoice = await sell(productId, 1)
    const wrong = await giveBack(invoice.id, productId, 1)
    await cancel(wrong.id)

    expect(await getReturnableInvoice(deps, staff, invoice.id)).toMatchObject({
      returnedSubtotal: 0,
      returnedTotal: 0,
      lines: [{ returnedQuantity: 0, returnedAmount: 0 }],
      returns: [{ id: wrong.id, status: 'CANCELLED' }],
    })
    await expect(giveBack(invoice.id, productId, 1)).resolves.toMatchObject({ status: 'DONE' })
  })

  it('R9: huỷ phiếu đầu rồi trả nốt vẫn hoàn đúng tổng hoá đơn', async () => {
    const productId = await withStock()
    const items = [{ productId, quantity: 3000, unitPrice: 4, discount: 2 }]
    const invoice = await sell(productId, 3, { items, paidCash: 10 })
    const first = await giveBack(invoice.id, productId, 1)
    const second = await giveBack(invoice.id, productId, 1)
    const third = await giveBack(invoice.id, productId, 1)
    await cancel(first.id)

    const again = await giveBack(invoice.id, productId, 1)

    expect(second.total + third.total + again.total).toBe(10)
  })

  it('R11: phần nợ được ghi lại thu được như trước', async () => {
    const productId = await withStock()
    const customerId = await createDebtor()
    const invoice = await sell(productId, 1, { customerId, paidCash: 0 })
    await cancel((await giveBack(invoice.id, productId, 1)).id)

    const debt = await getCustomerOpenDebt(deps, customerId)

    expect(debt.invoices).toMatchObject([{ id: invoice.id, remaining: 10_000 }])
  })

  it('R11: ghi nợ lại được cả khi khách vượt hạn mức', async () => {
    const productId = await withStock()
    const customerId = await createDebtor()
    const invoice = await sell(productId, 1, { customerId, paidCash: 0 })
    const saleReturn = await giveBack(invoice.id, productId, 1)
    await db.update(customers).set({ debtLimit: 0 }).where(eq(customers.id, customerId))

    await cancel(saleReturn.id)

    expect(await balanceOf(customerId)).toBe(10_000)
  })

  it('R5: huỷ hết phiếu trả thì hoá đơn gốc huỷ được', async () => {
    const productId = await withStock()
    const invoice = await sell(productId, 1)
    await cancel((await giveBack(invoice.id, productId, 1)).id)

    await cancelInvoice(deps, admin, invoice.id, { reason })

    expect(await quantityOf(productId, warehouseId)).toBe(10_000)
  })

  it('R3, R2: hàng trả về đã bán tiếp thì không huỷ được, không đổi gì', async () => {
    const productId = await withStock(1000)
    const customerId = await createDebtor()
    const invoice = await sell(productId, 1, { customerId, paidCash: 0 })
    const saleReturn = await giveBack(invoice.id, productId, 1)
    await sell(productId, 1)

    await expect(cancel(saleReturn.id)).rejects.toThrow(failsWith(ErrorCode.InsufficientStock))

    expect(await balanceOf(customerId)).toBe(0)
    expect((await returnsOf(invoice.id))[0]?.status).toBe('DONE')
  })

  it('R3: kho cho phép tồn âm thì huỷ được dù hàng trả về đã bán tiếp', async () => {
    await db.update(warehouses).set({ allowNegativeStock: true }).where(eq(warehouses.id, warehouseId))
    const productId = await withStock(1000)
    const saleReturn = await giveBack((await sell(productId, 1)).id, productId, 1)
    await sell(productId, 1)

    await cancel(saleReturn.id)

    expect(await quantityOf(productId, warehouseId)).toBe(-1000)
  })

  it('R5, R4: hai lần huỷ cùng lúc chỉ một lần được', async () => {
    const productId = await withStock()
    const customerId = await createDebtor()
    const invoice = await sell(productId, 1, { customerId, paidCash: 0 })
    const saleReturn = await giveBack(invoice.id, productId, 1)

    const results = await Promise.allSettled([cancel(saleReturn.id), cancel(saleReturn.id)])

    expect(results.map((result) => result.status).sort()).toEqual(['fulfilled', 'rejected'])
    expect(await quantityOf(productId, warehouseId)).toBe(9000)
    expect(await balanceOf(customerId)).toBe(10_000)
    await expect(cancel(saleReturn.id)).rejects.toThrow(failsWith(ErrorCode.DocumentCompleted))
  })

  it('R4: một phiếu bị huỷ rồi có phiếu mới chen vào thì phiếu đang lập không được lưu', async () => {
    const productId = await withStock()
    const invoice = await sell(productId, 3)
    const earlier = await giveBack(invoice.id, productId, 1)
    // Số phiếu còn hiệu lực trước và sau đều là 1, nhưng số đã trả đã khác.
    const racing = interrupted(2, async () => {
      await cancel(earlier.id)
      await giveBack(invoice.id, productId, 2)
    })

    await expect(createSaleReturn(racing, staff, invoice.id, returnInput(productId, 2))).rejects.toThrow(
      failsWith(ErrorCode.InvoiceChanged),
    )

    expect(await quantityOf(productId, warehouseId)).toBe(9000)
  })

  it('R12: nhân viên không huỷ được, kể cả phiếu của mình', async () => {
    const productId = await withStock()
    const saleReturn = await giveBack((await sell(productId, 1)).id, productId, 1)

    await expect(cancel(saleReturn.id, staff)).rejects.toThrow(failsWith(ErrorCode.Forbidden))
  })

  it('R12: phiếu của cửa hàng khác, hoặc ID là hoá đơn bán, thì báo không tìm thấy', async () => {
    const productId = await withStock()
    const invoice = await sell(productId, 1)
    const saleReturn = await giveBack(invoice.id, productId, 1)
    const elsewhere = { ...admin, currentStoreId: await createStore() }

    await expect(cancel(saleReturn.id, elsewhere)).rejects.toThrow(failsWith(ErrorCode.NotFound))
    await expect(cancel(invoice.id)).rejects.toThrow(failsWith(ErrorCode.NotFound))
    await expect(cancelInvoice(deps, admin, saleReturn.id, { reason })).rejects.toThrow(
      failsWith(ErrorCode.NotFound),
    )
  })
})
