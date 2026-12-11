import {
  CancelledDoc,
  InvoiceList,
  InvoiceReceipt,
  newUuid,
  ReturnableInvoice,
  SaleReturn,
} from '@kimhuyhoang/shared'
import { describe, expect, it } from 'vitest'
import { changeStock, createProduct } from '../factories/catalog'
import { createDebtor } from '../factories/customers'
import { adminInStore, call, cookieFor } from '../factories/http'
import { assignStores, createUser } from '../factories/users'

/** Cửa hàng có kho bán, một nhân viên đang đăng nhập và một món còn 5 cái. */
async function setup() {
  const { storeId, warehouseId, cookie: adminCookie } = await adminInStore({ isDefaultForStore: true })
  const staff = await createUser()
  await assignStores(staff.id, storeId)
  const cookie = await cookieFor(staff.username)
  await call('POST', '/auth/current-store', { cookie, body: { storeId } })
  const productId = await createProduct({ costPrice: 7000 })
  await changeStock(productId, warehouseId, 5000).run()
  const body = {
    id: newUuid(),
    customerId: null as string | null,
    items: [{ productId, quantity: 1000, unitPrice: 10_000, discount: 0 }],
    discount: 0,
    paidCash: 10_000,
    paidTransfer: 0,
  }
  return { cookie, body, adminCookie, productId }
}

describe('POST /invoices', () => {
  it('R13: nhân viên lưu hoá đơn được 201, gửi lại được 200 với cùng hoá đơn', async () => {
    const { cookie, body } = await setup()

    const first = await call('POST', '/invoices', { cookie, body })
    const second = await call('POST', '/invoices', { cookie, body })

    expect([first.status, second.status]).toEqual([201, 200])
    expect(await second.json()).toEqual(await first.json())
  })

  it('R12: response không có giá vốn', async () => {
    const { cookie, body } = await setup()

    const response = await call('POST', '/invoices', { cookie, body })

    expect(await response.text()).not.toMatch(/cost|:7000[,}\]]/i)
  })

  it('dữ liệu sai được 400', async () => {
    const { cookie, body } = await setup()

    const response = await call('POST', '/invoices', { cookie, body: { ...body, items: [] } })

    expect(response.status).toBe(400)
    expect(await response.json()).toMatchObject({ error: { code: 'VALIDATION_ERROR' } })
  })

  it.each([
    ['INSUFFICIENT_STOCK', { quantity: 6000, paidCash: 60_000, debtor: false }],
    ['DEBT_CUSTOMER_REQUIRED', { quantity: 1000, paidCash: 0, debtor: false }],
    ['DEBT_LIMIT_EXCEEDED', { quantity: 1000, paidCash: 0, debtor: true }],
  ])('%s được 409', async (code, { quantity, paidCash, debtor }) => {
    const { cookie, body } = await setup()
    const customerId = debtor ? await createDebtor(0) : null
    const items = body.items.map((item) => ({ ...item, quantity }))

    const response = await call('POST', '/invoices', {
      cookie,
      body: { ...body, items, paidCash, customerId },
    })

    expect(response.status).toBe(409)
    expect(await response.json()).toMatchObject({ error: { code } })
  })
})

describe('GET /invoices/{id}/receipt', () => {
  it('R12: nhân viên đọc được dữ liệu in hoá đơn của mình, không có giá vốn', async () => {
    const { cookie, body } = await setup()
    await call('POST', '/invoices', { cookie, body })

    const response = await call('GET', `/invoices/${body.id}/receipt`, { cookie })

    expect(response.status).toBe(200)
    const text = await response.text()
    expect(InvoiceReceipt.parse(JSON.parse(text))).toMatchObject({ id: body.id, customer: null })
    expect(text).not.toMatch(/cost|:7000[,}\]]/i)
  })

  it('R12: hoá đơn của cửa hàng khác được 404', async () => {
    const { cookie, body } = await setup()
    await call('POST', '/invoices', { cookie, body })
    const other = await setup()

    const response = await call('GET', `/invoices/${body.id}/receipt`, { cookie: other.cookie })

    expect(response.status).toBe(404)
  })
})

describe('GET /invoices', () => {
  it('F6: nhân viên xem được lịch sử bán của mình, không có giá vốn', async () => {
    const { cookie, body } = await setup()
    await call('POST', '/invoices', { cookie, body })

    const response = await call('GET', '/invoices', { cookie })

    expect(response.status).toBe(200)
    const text = await response.text()
    expect(text).not.toMatch(/cost|:7000[,}\]]/i)
    expect(InvoiceList.parse(JSON.parse(text))).toMatchObject({ total: 1, items: [{ id: body.id }] })
  })

  it.each(['from=2026-12-10&to=2026-12-01', 'sort=total', 'status=DRAFT', 'pageSize=101'])(
    'query sai (%s) được 400',
    async (query) => {
      const { cookie } = await setup()

      const response = await call('GET', `/invoices?${query}`, { cookie })

      expect(response.status).toBe(400)
    },
  )
})

describe('POST /invoices/{id}/cancel', () => {
  it('R5: Admin huỷ được 200, thiếu lý do được 400, huỷ lần hai được 409', async () => {
    const { cookie, body, adminCookie } = await setup()
    await call('POST', '/invoices', { cookie, body })
    const cancel = (reason: string) =>
      call('POST', `/invoices/${body.id}/cancel`, { cookie: adminCookie, body: { reason } })

    const blank = await cancel('  ')
    const done = await cancel('Nhập nhầm')
    const again = await cancel('Nhập nhầm')

    expect([blank.status, done.status, again.status]).toEqual([400, 200, 409])
    expect(CancelledDoc.parse(await done.json())).toMatchObject({ id: body.id, status: 'CANCELLED' })
    expect(await again.json()).toMatchObject({ error: { code: 'DOCUMENT_COMPLETED' } })
  })

  it('R12: nhân viên không huỷ được hoá đơn của mình (403)', async () => {
    const { cookie, body } = await setup()
    await call('POST', '/invoices', { cookie, body })

    const response = await call('POST', `/invoices/${body.id}/cancel`, { cookie, body: { reason: 'x' } })

    expect(response.status).toBe(403)
  })

  it('R12: hoá đơn của cửa hàng khác được 404', async () => {
    const { cookie, body } = await setup()
    await call('POST', '/invoices', { cookie, body })
    const other = await setup()

    const response = await call('POST', `/invoices/${body.id}/cancel`, {
      cookie: other.adminCookie,
      body: { reason: 'x' },
    })

    expect(response.status).toBe(404)
  })
})

describe('trả hàng', () => {
  const sold = async () => {
    const context = await setup()
    await call('POST', '/invoices', { cookie: context.cookie, body: context.body })
    const returnBody = {
      id: newUuid(),
      items: [{ productId: context.productId, quantity: 1000 }],
      refundMethod: 'CASH',
    }
    return { ...context, path: `/invoices/${context.body.id}/returns`, returnBody }
  }

  it('R13: lưu phiếu trả được 201, gửi lại được 200 với cùng phiếu', async () => {
    const { cookie, path, returnBody } = await sold()

    const first = await call('POST', path, { cookie, body: returnBody })
    const second = await call('POST', path, { cookie, body: returnBody })

    expect([first.status, second.status]).toEqual([201, 200])
    const saved = SaleReturn.parse(await first.json())
    expect(saved).toMatchObject({ total: 10_000, paidCash: 10_000 })
    expect(await second.json()).toEqual(saved)
  })

  it('trả quá số đã mua được 409', async () => {
    const { cookie, path, returnBody, productId } = await sold()

    const response = await call('POST', path, {
      cookie,
      body: { ...returnBody, items: [{ productId, quantity: 2000 }] },
    })

    expect(response.status).toBe(409)
    expect(await response.json()).toMatchObject({ error: { code: 'RETURN_QUANTITY_EXCEEDED' } })
  })

  it('R5: huỷ hoá đơn đã có phiếu trả được 409', async () => {
    const { cookie, adminCookie, body, path, returnBody } = await sold()
    await call('POST', path, { cookie, body: returnBody })

    const response = await call('POST', `/invoices/${body.id}/cancel`, {
      cookie: adminCookie,
      body: { reason: 'Nhầm' },
    })

    expect(response.status).toBe(409)
    expect(await response.json()).toMatchObject({ error: { code: 'INVOICE_HAS_RETURNS' } })
  })

  it('R5: Admin huỷ phiếu trả được 200, huỷ lần nữa được 409; nhân viên được 403', async () => {
    const { cookie, adminCookie, path, returnBody } = await sold()
    await call('POST', path, { cookie, body: returnBody })
    const cancel = (as: string) =>
      call('POST', `/sale-returns/${returnBody.id}/cancel`, { cookie: as, body: { reason: 'Nhầm' } })

    const byStaff = await cancel(cookie)
    const first = await cancel(adminCookie)
    const second = await cancel(adminCookie)

    expect([byStaff.status, first.status, second.status]).toEqual([403, 200, 409])
    expect(CancelledDoc.parse(await first.json())).toMatchObject({ id: returnBody.id, status: 'CANCELLED' })
  })

  it.each([{ items: [] }, { refundMethod: 'CARD' }, { id: 'abc' }])(
    'dữ liệu sai (%o) được 400',
    async (wrong) => {
      const { cookie, path, returnBody } = await sold()

      const response = await call('POST', path, { cookie, body: { ...returnBody, ...wrong } })

      expect(response.status).toBe(400)
    },
  )

  it('R12: đọc số còn trả được, không có giá vốn; nhân viên cửa hàng khác được 404', async () => {
    const { cookie, body } = await sold()
    const other = await setup()

    const own = await call('GET', `/invoices/${body.id}/returnable`, { cookie })
    const foreign = await call('GET', `/invoices/${body.id}/returnable`, { cookie: other.cookie })

    expect([own.status, foreign.status]).toEqual([200, 404])
    const text = await own.text()
    expect(text).not.toMatch(/cost|:7000[,}\]]/i)
    expect(ReturnableInvoice.parse(JSON.parse(text))).toMatchObject({ total: 10_000, returns: [] })
  })
})
