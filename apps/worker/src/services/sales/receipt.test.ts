import { type CreateInvoiceInput, ErrorCode, newUuid } from '@kimhuyhoang/shared'
import { eq } from 'drizzle-orm'
import { beforeEach, describe, expect, it } from 'vitest'
import { changeStock, createProduct, createStore, createWarehouse, db } from '../../../test/factories/catalog'
import { createDebtor } from '../../../test/factories/customers'
import { createUser, testDeps } from '../../../test/factories/users'
import { runBatch } from '../../db/batch'
import { invoices } from '../../db/schema/sales'
import { buildCredit } from '../debt'
import type { Actor } from '../deps'
import { createInvoice, getInvoiceReceipt } from '.'

const { deps, clock } = testDeps()

let storeId: string
let productId: string
let staff: Actor
let admin: Actor

const actorFor = async (role: 'ADMIN' | 'USER', currentStoreId: string | null): Promise<Actor> => {
  const user = await createUser({ role, fullName: role === 'USER' ? 'Nhân viên Hoa' : 'Quản trị' })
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
  storeId = await createStore({
    code: `S${newUuid().slice(-8)}`,
    name: 'Tạp hoá Kim Huy',
    address: '12 Lê Lợi',
    phone: '0901234567',
    receiptFooter: 'Cảm ơn quý khách',
  })
  const warehouseId = await createWarehouse({ storeId, isDefaultForStore: true })
  productId = await createProduct({ name: 'Bút bi', unit: 'cây', costPrice: 3000 })
  await changeStock(productId, warehouseId, 100_000).run()
  staff = await actorFor('USER', storeId)
  admin = await actorFor('ADMIN', storeId)
})

/** Bán 2 cây giá 10.000đ; mặc định khách lẻ trả đủ. */
const sell = async (values: Partial<CreateInvoiceInput> = {}, seller = staff) => {
  clock.now += 1000
  const { invoice } = await createInvoice(deps, seller, {
    id: newUuid(),
    customerId: null,
    items: [{ productId, quantity: 2000, unitPrice: 10_000, discount: 0 }],
    discount: 0,
    paidCash: 20_000,
    paidTransfer: 0,
    ...values,
  })
  return invoice
}

const payDebt = (customerId: string, amount: number) => credit(customerId, amount, 'PAYMENT', newUuid())

/** Bút toán đảo khi huỷ hoá đơn: cùng `refId`, số âm. */
const reverseDebt = (customerId: string, amount: number, invoiceId: string) =>
  credit(customerId, amount, 'INVOICE', invoiceId)

const credit = async (customerId: string, amount: number, refType: 'INVOICE' | 'PAYMENT', refId: string) => {
  clock.now += 1000
  await runBatch(
    db,
    buildCredit(db, {
      customerId,
      storeId,
      amount,
      refType,
      refId,
      createdBy: staff.userId,
      now: clock.now,
      newId: deps.newId,
    }),
  )
}

const failsWith = (code: ErrorCode) => expect.objectContaining({ code }) as Error

describe('dữ liệu in hoá đơn', () => {
  it('F5: đủ thông tin cửa hàng, người bán, dòng hàng và tiền', async () => {
    const invoice = await sell()

    const receipt = await getInvoiceReceipt(deps, staff, invoice.id)

    expect(receipt).toMatchObject({
      invoiceNo: invoice.invoiceNo,
      status: 'DONE',
      total: 20_000,
      paidCash: 20_000,
      store: {
        name: 'Tạp hoá Kim Huy',
        address: '12 Lê Lợi',
        phone: '0901234567',
        receiptFooter: 'Cảm ơn quý khách',
      },
      sellerName: 'Nhân viên Hoa',
      customer: null,
      debt: null,
      items: [{ productName: 'Bút bi', unit: 'cây', quantity: 2000, unitPrice: 10_000, lineTotal: 20_000 }],
    })
  })

  it('cửa hàng chưa nhập địa chỉ, điện thoại, dòng cuối thì để chuỗi rỗng', async () => {
    const bare = await createStore({ code: `S${newUuid().slice(-8)}` })
    const warehouseId = await createWarehouse({ storeId: bare, isDefaultForStore: true })
    await changeStock(productId, warehouseId, 10_000).run()
    const seller = await actorFor('USER', bare)
    const invoice = await sell({}, seller)

    const { store } = await getInvoiceReceipt(deps, seller, invoice.id)

    expect(store).toMatchObject({ address: '', phone: '', receiptFooter: '' })
  })

  it('R5: hoá đơn đã huỷ vẫn đọc được, kèm trạng thái đã huỷ', async () => {
    const invoice = await sell()
    await db
      .update(invoices)
      .set({ status: 'CANCELLED', cancelledBy: admin.userId, cancelledAt: clock.now })
      .where(eq(invoices.id, invoice.id))

    expect((await getInvoiceReceipt(deps, staff, invoice.id)).status).toBe('CANCELLED')
  })
})

describe('nợ cũ và nợ mới', () => {
  it('R11: lấy tại thời điểm lập hoá đơn, trả nợ sau đó không làm đổi bản in lại', async () => {
    const customerId = await createDebtor(1_000_000, { name: 'Chị Lan', phone: '0987000111' })
    const first = await sell({ customerId, paidCash: 5000 })
    const second = await sell({ customerId, paidCash: 0 })
    await payDebt(customerId, 35_000)

    expect(await getInvoiceReceipt(deps, staff, first.id)).toMatchObject({
      customer: { name: 'Chị Lan', phone: '0987000111' },
      debtAmount: 15_000,
      debt: { before: 0, after: 15_000 },
    })
    expect((await getInvoiceReceipt(deps, staff, second.id)).debt).toEqual({
      before: 15_000,
      after: 35_000,
    })
  })

  it('R11: khách trả đủ thì nợ cũ bằng nợ mới, là dư nợ lúc bán', async () => {
    const customerId = await createDebtor()
    await sell({ customerId, paidCash: 0 })
    await payDebt(customerId, 8000)
    const paid = await sell({ customerId })
    await sell({ customerId, paidCash: 0 })

    expect((await getInvoiceReceipt(deps, staff, paid.id)).debt).toEqual({ before: 12_000, after: 12_000 })
  })

  it('R5, R11: huỷ hoá đơn ghi nợ (có bút toán đảo) vẫn in đúng nợ cũ và nợ mới ban đầu', async () => {
    const customerId = await createDebtor()
    const invoice = await sell({ customerId, paidCash: 0 })
    await reverseDebt(customerId, 20_000, invoice.id)

    expect((await getInvoiceReceipt(deps, staff, invoice.id)).debt).toEqual({ before: 0, after: 20_000 })
  })

  it('R11: khách chưa nợ lần nào thì nợ cũ và nợ mới bằng 0', async () => {
    const customerId = await createDebtor()
    const invoice = await sell({ customerId })

    expect((await getInvoiceReceipt(deps, staff, invoice.id)).debt).toEqual({ before: 0, after: 0 })
  })
})

describe('quyền xem', () => {
  it('R12: nhân viên không xem được hoá đơn của người khác', async () => {
    const invoice = await sell()
    const other = await actorFor('USER', storeId)

    await expect(getInvoiceReceipt(deps, other, invoice.id)).rejects.toEqual(failsWith(ErrorCode.NotFound))
  })

  it('R12: nhân viên đang ở cửa hàng khác không xem được hoá đơn đã bán ở cửa hàng trước', async () => {
    const invoice = await sell()
    const elsewhere = { ...staff, currentStoreId: await createStore({ code: `S${newUuid().slice(-8)}` }) }

    await expect(getInvoiceReceipt(deps, elsewhere, invoice.id)).rejects.toEqual(
      failsWith(ErrorCode.NotFound),
    )
  })

  it('R12: Admin in được hoá đơn của mọi người, mọi cửa hàng', async () => {
    const invoice = await sell()
    const elsewhere = { ...admin, currentStoreId: null }

    const receipt = await getInvoiceReceipt(deps, elsewhere, invoice.id)

    expect(receipt.sellerName).toBe('Nhân viên Hoa')
  })

  it('R12: không có giá vốn, kể cả với Admin', async () => {
    const invoice = await sell()

    const receipt = await getInvoiceReceipt(deps, admin, invoice.id)

    expect(JSON.stringify(receipt)).not.toMatch(/cost/i)
  })

  it('R12: nhân viên chưa chọn cửa hàng thì bị từ chối', async () => {
    const invoice = await sell()

    await expect(getInvoiceReceipt(deps, { ...staff, currentStoreId: null }, invoice.id)).rejects.toEqual(
      failsWith(ErrorCode.Forbidden),
    )
  })

  it('hoá đơn không tồn tại thì báo không tìm thấy', async () => {
    await expect(getInvoiceReceipt(deps, admin, newUuid())).rejects.toEqual(failsWith(ErrorCode.NotFound))
  })
})
