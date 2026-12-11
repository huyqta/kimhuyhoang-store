import {
  API_SCOPES,
  ApiTokenList,
  CurrentUser,
  DebtPayment,
  ErrorResponse,
  InvoiceList,
  newUuid,
  StockReport,
} from '@kimhuyhoang/shared'
import { exports } from 'cloudflare:workers'
import { eq } from 'drizzle-orm'
import { describe, expect, it } from 'vitest'
import { customers, debtPayments } from '../../src/db/schema/customers'
import { bearer, createToken } from '../factories/api-tokens'
import { changeStock, createProduct, db } from '../factories/catalog'
import { addDebt, createDebtor } from '../factories/customers'
import { adminInStore, call, cookieFor } from '../factories/http'
import { assignStores, createUser } from '../factories/users'

/** Cửa hàng có kho bán, một món còn 5 cái (giá vốn 7000) và một Admin đang đăng nhập. */
async function setup() {
  const { storeId, warehouseId, cookie } = await adminInStore({ isDefaultForStore: true })
  const productId = await createProduct({ costPrice: 7000 })
  await changeStock(productId, warehouseId, 5000).run()
  const sale = () => ({
    id: newUuid(),
    customerId: null,
    items: [{ productId, quantity: 1000, unitPrice: 10_000, discount: 0 }],
    discount: 0,
    paidCash: 10_000,
    paidTransfer: 0,
  })
  return { storeId, warehouseId, cookie, productId, sale }
}

/** Như script bên ngoài: chỉ có header Authorization, không cookie, không Origin. */
const bot = (token: string, method: string, path: string, body?: unknown) =>
  exports.default.fetch(`http://localhost/api/v1${path}`, {
    method,
    headers: {
      authorization: `Bearer ${token}`,
      ...(body !== undefined && { 'content-type': 'application/json' }),
    },
    ...(body !== undefined && { body: JSON.stringify(body) }),
  })

const errorCode = async (response: Response) => ErrorResponse.parse(await response.json()).error.code

describe('quản lý API token', () => {
  it('R14: token chỉ trả một lần lúc tạo, danh sách không có', async () => {
    const { storeId, cookie } = await setup()

    const { id, token } = await createToken(cookie, { storeId, scopes: ['stock:read'] })
    const list = await call('GET', '/api-tokens?limit=200', { cookie })
    const text = await list.text()

    expect(text).not.toContain(token)
    expect(ApiTokenList.parse(JSON.parse(text)).items.map((item) => item.id)).toContain(id)
  })

  it.each([
    ['không có scope', { scopes: [] }],
    ['scope lạ', { scopes: ['users:write'] }],
    ['hạn dùng âm', { expiresInDays: -1 }],
    ['thiếu tên', { name: ' ' }],
  ])('%s → 400', async (_label, change) => {
    const { storeId, cookie } = await setup()
    const body = { name: 'Bot', storeId, scopes: ['stock:read'], expiresInDays: null, ...change }

    const response = await call('POST', '/api-tokens', { cookie, body })

    expect(response.status).toBe(400)
  })
})

describe('gọi API bằng token', () => {
  it('R14: token đúng scope đọc được', async () => {
    const { storeId, cookie } = await setup()
    const { token } = await createToken(cookie, { storeId, scopes: ['stock:read'] })

    const response = await bot(token, 'GET', '/stock-report')

    expect(response.status).toBe(200)
  })

  it('R14: token thiếu scope bị từ chối 403', async () => {
    const { storeId, cookie, sale } = await setup()
    const { token } = await createToken(cookie, { storeId, scopes: ['sales:read'] })

    const read = await bot(token, 'GET', '/stock-report')
    const write = await bot(token, 'POST', '/invoices', sale())

    expect([read.status, write.status]).toEqual([403, 403])
    expect(await errorCode(read)).toBe('FORBIDDEN')
  })

  it('R14: token bị thu hồi bị từ chối ngay ở request kế tiếp', async () => {
    const { storeId, cookie } = await setup()
    const { id, token } = await createToken(cookie, { storeId, scopes: ['stock:read'] })
    expect((await bot(token, 'GET', '/stock-report')).status).toBe(200)

    expect((await call('POST', `/api-tokens/${id}/revoke`, { cookie })).status).toBe(204)
    const response = await bot(token, 'GET', '/stock-report')

    expect(response.status).toBe(401)
    expect(await errorCode(response)).toBe('UNAUTHENTICATED')
  })

  it.each(['khh_sai', ''])('token sai "%s" không được dùng cookie đi kèm để qua', async (token) => {
    const { cookie } = await setup()

    const response = await call('GET', '/stock-report', { cookie, headers: bearer(token) })

    expect(response.status).toBe(401)
  })

  it('R14: token không gọi được route admin hay route tài khoản, dù đủ mọi scope', async () => {
    const { storeId, cookie } = await setup()
    const { token } = await createToken(cookie, { storeId, scopes: API_SCOPES })

    const statuses = await Promise.all(
      ['/api-tokens', '/users', '/auth/me', '/dashboard'].map(
        async (path) => (await bot(token, 'GET', path)).status,
      ),
    )

    expect(statuses).toEqual([403, 403, 403, 403])
  })

  it('R12: chỉ thấy tồn của cửa hàng mình, không có giá vốn, dù xin cửa hàng khác', async () => {
    const mine = await setup()
    const other = await setup()
    const { token } = await createToken(mine.cookie, { storeId: mine.storeId, scopes: ['stock:read'] })

    const response = await bot(token, 'GET', `/stock-report?storeId=${other.storeId}`)
    const text = await response.text()
    const { items } = StockReport.parse(JSON.parse(text))

    expect(items.map((item) => item.productId)).toContain(mine.productId)
    expect(items.map((item) => item.productId)).not.toContain(other.productId)
    expect(text).not.toMatch(/cost|:7000[,}\]]/i)
  })

  it('R14: sales:write lập hoá đơn ở cửa hàng của token, gửi lại không tạo trùng (R13)', async () => {
    const { storeId, cookie, sale } = await setup()
    const { token } = await createToken(cookie, { storeId, scopes: ['sales:write'] })
    const body = sale()

    const first = await bot(token, 'POST', '/invoices', body)
    const second = await bot(token, 'POST', '/invoices', body)

    expect([first.status, second.status]).toEqual([201, 200])
    expect(await first.text()).not.toMatch(/cost|:7000[,}\]]/i)
  })

  it('R14: debt:write thu nợ ở cửa hàng của token, đứng tên Admin tạo token (R11, R13)', async () => {
    const { storeId, cookie } = await setup()
    const customerId = await createDebtor()
    await addDebt(customerId, storeId, 100_000)
    const { token } = await createToken(cookie, { storeId, scopes: ['debt:write'] })
    const body = { id: newUuid(), customerId, amount: 40_000, method: 'CASH', note: '' }
    const { id: adminId } = CurrentUser.parse(await (await call('GET', '/auth/me', { cookie })).json())

    const first = await bot(token, 'POST', '/debt-payments', body)
    const second = await bot(token, 'POST', '/debt-payments', body)

    expect([first.status, second.status]).toEqual([201, 200])
    expect(DebtPayment.parse(await first.json()).createdBy).toBe(adminId)
    const saved = await db.select().from(debtPayments).where(eq(debtPayments.id, body.id))
    expect(saved.map((row) => row.storeId)).toEqual([storeId])
    const customer = await db.select().from(customers).where(eq(customers.id, customerId)).get()
    expect(customer?.debtBalance).toBe(60_000)
  })

  it('sales:read thấy hoá đơn của mọi người bán ở cửa hàng đó, không thấy cửa hàng khác (R12)', async () => {
    const mine = await setup()
    const other = await setup()
    const staff = await createUser()
    await assignStores(staff.id, mine.storeId)
    const staffCookie = await cookieFor(staff.username)
    const bySeller = mine.sale()
    const elsewhere = other.sale()
    expect((await call('POST', '/invoices', { cookie: staffCookie, body: bySeller })).status).toBe(201)
    expect((await call('POST', '/invoices', { cookie: other.cookie, body: elsewhere })).status).toBe(201)
    const { token } = await createToken(mine.cookie, { storeId: mine.storeId, scopes: ['sales:read'] })

    const list = InvoiceList.parse(await (await bot(token, 'GET', '/invoices')).json())
    const own = await bot(token, 'GET', `/invoices/${bySeller.id}/receipt`)
    const foreign = await bot(token, 'GET', `/invoices/${elsewhere.id}/receipt`)

    expect(list.items.map((item) => item.id)).toEqual([bySeller.id])
    expect([own.status, foreign.status]).toEqual([200, 404])
    expect(await own.text()).not.toMatch(/cost|:7000[,}\]]/i)
  })
})
