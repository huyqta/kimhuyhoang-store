import { type CreateInvoiceInput, ErrorCode, newUuid, vnDayRange } from '@kimhuyhoang/shared'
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
import { storePrices } from '../../db/schema/catalog'
import { customerDebtLedger, customers } from '../../db/schema/customers'
import { auditLogs, docCounters } from '../../db/schema/documents'
import { stockMovements } from '../../db/schema/inventory'
import { invoiceItems, invoices } from '../../db/schema/sales'
import type { Actor } from '../deps'
import { createInvoice } from '.'

// 15:00 ngày 15/01/2027 giờ Việt Nam.
const { deps, clock } = testDeps()

let storeId: string
let storeCode: string
let warehouseId: string
let staff: Actor
let admin: Actor

const actorFor = async (role: 'ADMIN' | 'USER', currentStoreId: string | null): Promise<Actor> => {
  const user = await createUser({ role })
  return {
    userId: user.id,
    username: user.username,
    fullName: user.fullName,
    role,
    sessionId: '',
    currentStoreId,
  }
}

beforeEach(async () => {
  storeCode = `S${newUuid().slice(-8)}`
  storeId = await createStore({ code: storeCode })
  warehouseId = await createWarehouse({ storeId, isDefaultForStore: true })
  staff = await actorFor('USER', storeId)
  admin = await actorFor('ADMIN', storeId)
})

const withStock = async (quantity: number, values: Parameters<typeof createProduct>[0] = {}) => {
  const productId = await createProduct(values)
  await changeStock(productId, warehouseId, quantity).run()
  return productId
}

const line = (productId: string, values: Partial<CreateInvoiceInput['items'][number]> = {}) => ({
  productId,
  quantity: 1000,
  unitPrice: 10_000,
  discount: 0,
  ...values,
})

/** Mặc định: khách lẻ trả đủ bằng tiền mặt. */
const sale = (
  items: CreateInvoiceInput['items'],
  values: Partial<CreateInvoiceInput> = {},
): CreateInvoiceInput => ({
  id: newUuid(),
  customerId: null,
  items,
  discount: 0,
  paidCash: items.reduce((sum, item) => sum + (item.unitPrice * item.quantity) / 1000, 0),
  paidTransfer: 0,
  ...values,
})

const failsWith = (code: ErrorCode) => expect.objectContaining({ code }) as Error

const balanceOf = async (customerId: string) =>
  (await db.select().from(customers).where(eq(customers.id, customerId)).get())?.debtBalance

const ledgerOf = (customerId: string) =>
  db.select().from(customerDebtLedger).where(eq(customerDebtLedger.customerId, customerId))

/** Không để lại gì: không hoá đơn, không số, không sổ kho. */
const expectNothingSaved = async (id: string) => {
  expect(await db.select().from(invoices).where(eq(invoices.id, id))).toEqual([])
  expect(await db.select().from(invoiceItems).where(eq(invoiceItems.invoiceId, id))).toEqual([])
  expect(await db.select().from(stockMovements).where(eq(stockMovements.refId, id))).toEqual([])
  expect(await db.select().from(docCounters).where(eq(docCounters.storeId, storeId))).toEqual([])
}

describe('bán hàng trả đủ', () => {
  it('R1, R8: lưu hoá đơn, trừ tồn kho bán mặc định và ghi sổ kho', async () => {
    const productId = await withStock(10_000)

    const { invoice, replayed } = await createInvoice(
      deps,
      staff,
      sale([line(productId, { quantity: 3000 })]),
    )

    expect(replayed).toBe(false)
    expect(invoice).toMatchObject({
      invoiceNo: `HD-${storeCode}-000001`,
      status: 'DONE',
      warehouseId,
      customerId: null,
      total: 30_000,
      paidCash: 30_000,
      debtAmount: 0,
      createdBy: staff.userId,
      items: [{ productId, quantity: 3000, unitPrice: 10_000, lineTotal: 30_000 }],
    })
    expect(await quantityOf(productId, warehouseId)).toBe(7000)
    expect(await db.select().from(stockMovements).where(eq(stockMovements.refId, invoice.id))).toMatchObject([
      { productId, quantityChange: -3000, quantityAfter: 7000, refType: 'INVOICE' },
    ])
  })

  it('R9: giảm giá theo dòng và cả đơn, làm tròn half-up, trả bằng hai hình thức', async () => {
    const rice = await withStock(5000)
    const pen = await withStock(5000)
    const items = [
      line(rice, { quantity: 500, unitPrice: 333 }),
      line(pen, { quantity: 2000, unitPrice: 5000, discount: 1000 }),
    ]

    const { invoice } = await createInvoice(
      deps,
      staff,
      sale(items, { discount: 167, paidCash: 4000, paidTransfer: 5000 }),
    )

    expect(invoice.items.map((item) => item.lineTotal)).toEqual([167, 9000])
    expect(invoice).toMatchObject({ subtotal: 9167, discount: 167, total: 9000, debtAmount: 0 })
  })

  it('giữ đúng giá nhân viên nhập, kể cả khác giá niêm yết và giá riêng của cửa hàng', async () => {
    const productId = await withStock(5000, { salePrice: 20_000 })
    await db.insert(storePrices).values({ storeId, productId, salePrice: 18_000, updatedAt: 0 })

    const { invoice } = await createInvoice(deps, staff, sale([line(productId, { unitPrice: 15_000 })]))

    expect(invoice.items[0]?.unitPrice).toBe(15_000)
  })

  it('R6, R12: lưu giá vốn lúc bán, không trả giá vốn về', async () => {
    const productId = await withStock(5000, { costPrice: 3400 })

    const { invoice } = await createInvoice(deps, staff, sale([line(productId)]))

    const rows = await db.select().from(invoiceItems).where(eq(invoiceItems.invoiceId, invoice.id))
    expect(rows[0]?.costPrice).toBe(3400)
    expect(JSON.stringify(invoice)).not.toContain('costPrice')
  })

  it.each([
    ['giảm giá dòng lớn hơn tiền hàng', { discount: 10_001 }, {}],
    ['giảm giá đơn lớn hơn tổng', {}, { discount: 10_001 }],
    ['trả nhiều hơn tổng tiền', {}, { paidCash: 10_001 }],
  ])('R9: từ chối %s', async (_label, itemChange, change) => {
    const productId = await withStock(5000)
    const input = sale([line(productId, itemChange)], change)

    await expect(createInvoice(deps, staff, input)).rejects.toThrow(failsWith(ErrorCode.ValidationError))

    await expectNothingSaved(input.id)
  })
})

describe('tồn kho và hàng hoá', () => {
  it('R3, R2: một dòng bán vượt tồn thì không lưu gì, dòng đủ tồn cũng không bị trừ', async () => {
    const enough = await withStock(5000)
    const short = await withStock(1000)
    const input = sale([line(enough), line(short, { quantity: 2000 })])

    await expect(createInvoice(deps, staff, input)).rejects.toThrow(failsWith(ErrorCode.InsufficientStock))

    expect(await quantityOf(enough, warehouseId)).toBe(5000)
    await expectNothingSaved(input.id)
  })

  it('R10: không bán được hàng đã ngừng kinh doanh', async () => {
    const productId = await withStock(5000, { isActive: false })
    const input = sale([line(productId)])

    await expect(createInvoice(deps, staff, input)).rejects.toThrow(failsWith(ErrorCode.NotFound))

    await expectNothingSaved(input.id)
  })

  it('báo không tìm thấy khi hàng không tồn tại', async () => {
    const input = sale([line('khong-co')])

    await expect(createInvoice(deps, staff, input)).rejects.toThrow(failsWith(ErrorCode.NotFound))

    await expectNothingSaved(input.id)
  })

  it('R12: chưa chọn cửa hàng thì bị từ chối', async () => {
    const productId = await withStock(5000)

    await expect(
      createInvoice(deps, { ...staff, currentStoreId: null }, sale([line(productId)])),
    ).rejects.toThrow(failsWith(ErrorCode.Forbidden))
  })

  it('báo lỗi khi cửa hàng không có kho bán hàng', async () => {
    const productId = await withStock(5000)
    const bare = await createStore({ code: `S${newUuid().slice(-8)}` })

    await expect(
      createInvoice(deps, { ...staff, currentStoreId: bare }, sale([line(productId)])),
    ).rejects.toThrow(failsWith(ErrorCode.WarehouseNotEligible))
  })
})

describe('ghi nợ', () => {
  it('R11: phần chưa trả ghi vào sổ nợ, dư nợ bằng tổng sổ', async () => {
    const productId = await withStock(10_000)
    const customerId = await createDebtor()

    const first = await createInvoice(deps, staff, sale([line(productId)], { customerId, paidCash: 4000 }))
    await createInvoice(deps, staff, sale([line(productId)], { customerId, paidCash: 0 }))

    expect(first.invoice.debtAmount).toBe(6000)
    expect(await balanceOf(customerId)).toBe(16_000)
    const ledger = await ledgerOf(customerId)
    expect(ledger.map((row) => row.amount).sort((a, b) => a - b)).toEqual([6000, 10_000])
    // Bất biến: dư nợ = tổng sổ nợ; tồn = tồn ban đầu cộng tổng sổ kho.
    expect(ledger.reduce((sum, row) => sum + row.amount, 0)).toBe(await balanceOf(customerId))
    const movements = await db.select().from(stockMovements).where(eq(stockMovements.productId, productId))
    expect(await quantityOf(productId, warehouseId)).toBe(
      movements.reduce((sum, row) => sum + row.quantityChange, 10_000),
    )
    expect(ledger.find((row) => row.refId === first.invoice.id)).toMatchObject({
      storeId,
      refType: 'INVOICE',
      balanceAfter: 6000,
    })
  })

  it('khách đã chọn nhưng trả đủ thì không ghi sổ nợ, không cần số điện thoại', async () => {
    const productId = await withStock(5000)
    const customerId = await createDebtor(1_000_000, { phone: null })

    const { invoice } = await createInvoice(deps, staff, sale([line(productId)], { customerId }))

    expect(invoice.customerId).toBe(customerId)
    expect(await ledgerOf(customerId)).toEqual([])
  })

  it('R11: khách lẻ không được nợ', async () => {
    const productId = await withStock(5000)
    const input = sale([line(productId)], { paidCash: 0 })

    await expect(createInvoice(deps, staff, input)).rejects.toThrow(failsWith(ErrorCode.DebtCustomerRequired))

    await expectNothingSaved(input.id)
  })

  it('R11: khách chưa có số điện thoại không được nợ', async () => {
    const productId = await withStock(5000)
    const customerId = await createDebtor(1_000_000, { phone: null })
    const input = sale([line(productId)], { customerId, paidCash: 0 })

    await expect(createInvoice(deps, staff, input)).rejects.toThrow(failsWith(ErrorCode.DebtCustomerRequired))

    expect(await balanceOf(customerId)).toBe(0)
    await expectNothingSaved(input.id)
  })

  it('báo không tìm thấy khi khách không tồn tại', async () => {
    const productId = await withStock(5000)
    const input = sale([line(productId)], { customerId: 'khong-co', paidCash: 0 })

    await expect(createInvoice(deps, staff, input)).rejects.toThrow(failsWith(ErrorCode.NotFound))

    await expectNothingSaved(input.id)
  })

  it('R11, R2: nợ vượt hạn mức bị chặn, không lưu gì', async () => {
    const productId = await withStock(5000)
    const customerId = await createDebtor(9999)
    const input = sale([line(productId)], { customerId, paidCash: 0 })

    await expect(createInvoice(deps, staff, input)).rejects.toThrow(failsWith(ErrorCode.DebtLimitExceeded))

    expect(await balanceOf(customerId)).toBe(0)
    expect(await quantityOf(productId, warehouseId)).toBe(5000)
    await expectNothingSaved(input.id)
  })

  it('R11: nợ đúng bằng hạn mức thì được', async () => {
    const productId = await withStock(5000)
    const customerId = await createDebtor(10_000)

    await createInvoice(deps, staff, sale([line(productId)], { customerId, paidCash: 0 }))

    expect(await balanceOf(customerId)).toBe(10_000)
  })

  it('Admin cho vượt hạn mức thì lưu được và ghi audit', async () => {
    const productId = await withStock(5000)
    const customerId = await createDebtor(0)

    const { invoice } = await createInvoice(
      deps,
      admin,
      sale([line(productId)], { customerId, paidCash: 0, allowOverLimit: true }),
    )

    expect(await balanceOf(customerId)).toBe(10_000)
    expect(await db.select().from(auditLogs).where(eq(auditLogs.entityId, invoice.id))).toMatchObject([
      { action: 'invoice.over-debt-limit', actorId: admin.userId },
    ])
  })

  it('cho phép vượt nhưng chưa vượt thì không ghi audit', async () => {
    const productId = await withStock(5000)
    const customerId = await createDebtor()

    const { invoice } = await createInvoice(
      deps,
      admin,
      sale([line(productId)], { customerId, paidCash: 0, allowOverLimit: true }),
    )

    expect(await db.select().from(auditLogs).where(eq(auditLogs.entityId, invoice.id))).toEqual([])
  })

  it('R12: nhân viên không tự cho vượt hạn mức được', async () => {
    const productId = await withStock(5000)
    const customerId = await createDebtor(0)
    const input = sale([line(productId)], { customerId, paidCash: 0, allowOverLimit: true })

    await expect(createInvoice(deps, staff, input)).rejects.toThrow(failsWith(ErrorCode.Forbidden))

    await expectNothingSaved(input.id)
  })
})

describe('ngày bán', () => {
  it('không chọn ngày hoặc chọn hôm nay thì lấy giờ hiện tại', async () => {
    const productId = await withStock(5000)

    const omitted = await createInvoice(deps, staff, sale([line(productId)]))
    const today = await createInvoice(deps, staff, sale([line(productId)], { soldDate: '2027-01-15' }))

    expect(omitted.invoice.soldAt).toBe(clock.now)
    expect(today.invoice.soldAt).toBe(clock.now)
  })

  it.each(['2027-01-14', '2026-12-16'])(
    'ngày %s: ngày bán nằm trong ngày đã chọn, giờ nhập và sổ kho giữ giờ hiện tại',
    async (soldDate) => {
      const productId = await withStock(5000)

      const { invoice } = await createInvoice(deps, staff, sale([line(productId)], { soldDate }))

      const { start, end } = vnDayRange(soldDate)
      expect(invoice.soldAt).toBeGreaterThanOrEqual(start)
      expect(invoice.soldAt).toBeLessThan(end)
      expect(invoice.createdAt).toBe(clock.now)
      const [movement] = await db.select().from(stockMovements).where(eq(stockMovements.refId, invoice.id))
      expect(movement?.createdAt).toBe(clock.now)
    },
  )

  it.each([
    ['ngày mai', '2027-01-16'],
    ['quá 30 ngày trước', '2026-12-15'],
  ])('từ chối %s', async (_label, soldDate) => {
    const productId = await withStock(5000)
    const input = sale([line(productId)], { soldDate })

    await expect(createInvoice(deps, staff, input)).rejects.toThrow(failsWith(ErrorCode.ValidationError))

    await expectNothingSaved(input.id)
  })
})

describe('gửi lại', () => {
  it('R13: gửi lại cùng id trả hoá đơn đã lưu, không trừ kho hay ghi nợ lần hai', async () => {
    const productId = await withStock(1000)
    // Lần đầu dùng hết tồn và hết hạn mức: lần gửi lại vẫn phải thành công.
    const customerId = await createDebtor(10_000)
    const input = sale([line(productId)], { customerId, paidCash: 0 })

    const first = await createInvoice(deps, staff, input)
    const second = await createInvoice(deps, staff, input)

    expect(second.replayed).toBe(true)
    expect(second.invoice).toEqual(first.invoice)
    expect(await quantityOf(productId, warehouseId)).toBe(0)
    expect(await balanceOf(customerId)).toBe(10_000)
    expect(await ledgerOf(customerId)).toHaveLength(1)
  })

  it('R13: gửi lại sau nửa đêm, khi ngày bán đã quá hạn, vẫn trả hoá đơn đã lưu', async () => {
    const productId = await withStock(5000)
    const input = sale([line(productId)], { soldDate: '2026-12-16' })
    const first = await createInvoice(deps, staff, input)
    const tomorrow = { ...deps, now: () => clock.now + 86_400_000 }

    const second = await createInvoice(tomorrow, staff, input)

    expect(second).toEqual({ invoice: first.invoice, replayed: true })
  })

  it('R13, R12: người khác gửi cùng id không đọc được hoá đơn đó', async () => {
    const productId = await withStock(5000)
    const input = sale([line(productId)])
    await createInvoice(deps, staff, input)
    const other = await actorFor('USER', storeId)

    await expect(createInvoice(deps, other, input)).rejects.toThrow()

    expect(await quantityOf(productId, warehouseId)).toBe(4000)
  })
})
