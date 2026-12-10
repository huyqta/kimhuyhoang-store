import { type CreateInvoiceInput, ErrorCode, newUuid } from '@kimhuyhoang/shared'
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
import { invoices } from '../../db/schema/sales'
import type { Actor } from '../deps'
import { getStockCard } from '../stock-history'
import { cancelInvoice, createInvoice, getInvoiceReceipt } from '.'

const { deps, clock } = testDeps()
const reason = 'Nhập nhầm khách'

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

const withStock = async (quantity: number, values: Parameters<typeof createProduct>[0] = {}) => {
  const productId = await createProduct(values)
  await changeStock(productId, warehouseId, quantity).run()
  return productId
}

/** Bán mỗi hàng một cái giá 10.000đ; mặc định khách lẻ trả đủ. */
async function sell(productIds: string[], values: Partial<CreateInvoiceInput> = {}) {
  const { invoice } = await createInvoice(deps, staff, {
    id: newUuid(),
    customerId: null,
    items: productIds.map((productId) => ({ productId, quantity: 1000, unitPrice: 10_000, discount: 0 })),
    discount: 0,
    paidCash: productIds.length * 10_000,
    paidTransfer: 0,
    ...values,
  })
  return invoice
}

const balanceOf = async (customerId: string) =>
  (await db.select().from(customers).where(eq(customers.id, customerId)).get())?.debtBalance

const ledgerOf = (customerId: string) =>
  db.select().from(customerDebtLedger).where(eq(customerDebtLedger.customerId, customerId))

const movementsOf = (invoiceId: string) =>
  db.select().from(stockMovements).where(eq(stockMovements.refId, invoiceId))

const statusOf = async (id: string) =>
  (await db.select().from(invoices).where(eq(invoices.id, id)).get())?.status

const failsWith = (code: ErrorCode) => expect.objectContaining({ code }) as Error

describe('huỷ hoá đơn', () => {
  it('R5, R1: chuyển sang đã huỷ và hoàn lại tồn bằng bút toán đảo', async () => {
    const pen = await withStock(5000)
    const book = await withStock(3000)
    const invoice = await sell([pen, book])

    const cancelled = await cancelInvoice(deps, admin, invoice.id, { reason })

    expect(cancelled).toEqual({
      id: invoice.id,
      docNo: invoice.invoiceNo,
      status: 'CANCELLED',
      cancelledAt: clock.now,
    })
    expect(await db.select().from(invoices).where(eq(invoices.id, invoice.id)).get()).toMatchObject({
      status: 'CANCELLED',
      cancelledBy: admin.userId,
      cancelledAt: clock.now,
    })
    expect(await quantityOf(pen, warehouseId)).toBe(5000)
    expect(await quantityOf(book, warehouseId)).toBe(3000)
    // Dòng sổ cũ giữ nguyên, thêm dòng đảo; cộng cả sổ của hoá đơn lại bằng 0.
    const movements = await movementsOf(invoice.id)
    expect(movements.map((row) => row.quantityChange).sort((a, b) => a - b)).toEqual([
      -1000, -1000, 1000, 1000,
    ])
    expect(movements.filter((row) => row.quantityChange > 0).map((row) => row.quantityAfter)).toEqual(
      expect.arrayContaining([5000, 3000]),
    )
  })

  it('R5: thẻ kho đánh dấu dòng hoàn tồn là bút toán đảo', async () => {
    const productId = await withStock(5000)
    const kept = await sell([productId])
    const invoice = await sell([productId])

    await cancelInvoice(deps, admin, invoice.id, { reason })

    const card = await getStockCard(deps, admin, { productId, warehouseId, limit: 10 })
    expect(card.items.map((row) => [row.refId, row.quantityChange, row.isReversal])).toEqual([
      [invoice.id, 1000, true],
      [invoice.id, -1000, false],
      [kept.id, -1000, false],
    ])
    expect(card.currentQuantity).toBe(4000)
  })

  it('R5: ghi người huỷ và lý do vào audit_logs', async () => {
    const invoice = await sell([await withStock(5000)])

    await cancelInvoice(deps, admin, invoice.id, { reason })

    expect(await db.select().from(auditLogs).where(eq(auditLogs.entityId, invoice.id))).toMatchObject([
      { action: 'invoice.cancel', entity: 'invoice', actorId: admin.userId, reason },
    ])
  })

  it('R11: đảo đúng phần ghi nợ, dư nợ về như trước khi bán và bằng tổng sổ', async () => {
    const productId = await withStock(5000)
    const customerId = await createDebtor()
    await sell([productId], { customerId, paidCash: 3000 })
    const invoice = await sell([productId], { customerId, paidCash: 4000 })

    await cancelInvoice(deps, admin, invoice.id, { reason })

    expect(await balanceOf(customerId)).toBe(7000)
    const ledger = await ledgerOf(customerId)
    expect(ledger.reduce((sum, row) => sum + row.amount, 0)).toBe(7000)
    expect(ledger.filter((row) => row.refId === invoice.id)).toMatchObject([
      { amount: 6000, balanceAfter: 13_000 },
      { amount: -6000, balanceAfter: 7000, refType: 'INVOICE', storeId },
    ])
  })

  it('R11: hoá đơn trả đủ thì không thêm dòng sổ nợ', async () => {
    const customerId = await createDebtor()
    const invoice = await sell([await withStock(5000)], { customerId })

    await cancelInvoice(deps, admin, invoice.id, { reason })

    expect(await ledgerOf(customerId)).toEqual([])
  })

  it('R6: huỷ hoá đơn không đổi giá vốn', async () => {
    const productId = await withStock(5000, { costPrice: 3400 })
    const invoice = await sell([productId])

    await cancelInvoice(deps, admin, invoice.id, { reason })

    const product = await db.select().from(products).where(eq(products.id, productId)).get()
    expect(product?.costPrice).toBe(3400)
  })

  it('bản in của hoá đơn đã huỷ vẫn giữ nợ cũ, nợ mới lúc lập', async () => {
    const customerId = await createDebtor()
    const invoice = await sell([await withStock(5000)], { customerId, paidCash: 0 })

    await cancelInvoice(deps, admin, invoice.id, { reason })

    expect(await getInvoiceReceipt(deps, admin, invoice.id)).toMatchObject({
      status: 'CANCELLED',
      debt: { before: 0, after: 10_000 },
    })
  })
})

describe('không huỷ được', () => {
  it('R5, R2: huỷ lần hai bị từ chối, không hoàn tồn hay trừ nợ thêm', async () => {
    const productId = await withStock(5000)
    const customerId = await createDebtor()
    const invoice = await sell([productId], { customerId, paidCash: 0 })
    await cancelInvoice(deps, admin, invoice.id, { reason })

    await expect(cancelInvoice(deps, admin, invoice.id, { reason })).rejects.toThrow(
      failsWith(ErrorCode.DocumentCompleted),
    )

    expect(await quantityOf(productId, warehouseId)).toBe(5000)
    expect(await balanceOf(customerId)).toBe(0)
  })

  it('R5, R4: hai lần huỷ cùng lúc chỉ một lần được, tồn và nợ chỉ hoàn một lần', async () => {
    const productId = await withStock(5000)
    const customerId = await createDebtor()
    const invoice = await sell([productId], { customerId, paidCash: 0 })

    const results = await Promise.allSettled([
      cancelInvoice(deps, admin, invoice.id, { reason }),
      cancelInvoice(deps, admin, invoice.id, { reason }),
    ])

    expect(results.map((result) => result.status).sort()).toEqual(['fulfilled', 'rejected'])
    expect(await quantityOf(productId, warehouseId)).toBe(5000)
    expect(await balanceOf(customerId)).toBe(0)
    expect(await ledgerOf(customerId)).toHaveLength(2)
    expect(await movementsOf(invoice.id)).toHaveLength(2)
  })

  it('R12: nhân viên không huỷ được, kể cả hoá đơn của mình', async () => {
    const invoice = await sell([await withStock(5000)])

    await expect(cancelInvoice(deps, staff, invoice.id, { reason })).rejects.toThrow(
      failsWith(ErrorCode.Forbidden),
    )

    expect(await statusOf(invoice.id)).toBe('DONE')
  })

  it('R12: hoá đơn của cửa hàng khác thì báo không tìm thấy', async () => {
    const invoice = await sell([await withStock(5000)])
    const elsewhere = { ...admin, currentStoreId: await createStore() }

    await expect(cancelInvoice(deps, elsewhere, invoice.id, { reason })).rejects.toThrow(
      failsWith(ErrorCode.NotFound),
    )

    expect(await statusOf(invoice.id)).toBe('DONE')
  })
})
