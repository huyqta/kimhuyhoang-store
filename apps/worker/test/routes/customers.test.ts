import { Customer, CustomerList, Settings } from '@kimhuyhoang/shared'
import { describe, expect, it } from 'vitest'
import { call, cookieFor } from '../factories/http'
import { createUser } from '../factories/users'

const cookieOf = async (role: 'ADMIN' | 'USER') => cookieFor((await createUser({ role })).username)

const body = (values: Record<string, unknown> = {}) => ({
  name: 'Khách thử',
  phone: '',
  address: '',
  groupName: '',
  note: '',
  ...values,
})

async function createOk(cookie: string, values: Record<string, unknown> = {}) {
  const response = await call('POST', '/customers', { cookie, body: body(values) })
  expect(response.status).toBe(201)
  return Customer.parse(await response.json())
}

const errorOf = async (response: Response) => [response.status, await response.json()]

describe('API khách hàng', () => {
  it('nhân viên tạo, tìm, xem, sửa được khách', async () => {
    const cookie = await cookieOf('USER')
    const customer = await createOk(cookie, { name: 'Trần Văn Tám', phone: '0903 111 222' })
    expect(customer.phone).toBe('0903111222')

    const found = await call('GET', '/customers?q=tran%20van%20tam', { cookie })
    expect(CustomerList.parse(await found.json()).items).toEqual([customer])

    const read = await call('GET', `/customers/${customer.id}`, { cookie })
    expect(await read.json()).toEqual(customer)

    const patched = await call('PATCH', `/customers/${customer.id}`, { cookie, body: { note: 'Quen' } })
    expect(patched.status).toBe(200)
    expect(await patched.json()).toEqual({ ...customer, note: 'Quen' })
  })

  it('R12: nhân viên không đặt được hạn mức nợ và không xoá được khách', async () => {
    const cookie = await cookieOf('USER')
    const customer = await createOk(cookie)

    const writes = await Promise.all([
      call('POST', '/customers', { cookie, body: body({ debtLimit: 5_000_000 }) }),
      call('PATCH', `/customers/${customer.id}`, { cookie, body: { debtLimit: 5_000_000 } }),
      call('DELETE', `/customers/${customer.id}`, { cookie }),
    ])

    for (const response of writes) expect(response.status).toBe(403)
  })

  it('R11: dư nợ gửi lên bị bỏ qua', async () => {
    const cookie = await cookieOf('ADMIN')

    const customer = await createOk(cookie, { debtBalance: 999 })

    expect(customer.debtBalance).toBe(0)
  })

  it('trùng số điện thoại: 409', async () => {
    const cookie = await cookieOf('USER')
    await createOk(cookie, { phone: '0903333444' })

    const response = await call('POST', '/customers', { cookie, body: body({ phone: '+84903333444' }) })

    expect(await errorOf(response)).toMatchObject([409, { error: { code: 'DUPLICATE_CUSTOMER_PHONE' } }])
  })

  it.each([
    ['tên trống', { name: '  ' }],
    ['số điện thoại sai', { phone: 'abc' }],
    ['R9: hạn mức lẻ', { debtLimit: 1.5 }],
  ])('tạo khách với %s: 400', async (_label, values) => {
    const cookie = await cookieOf('ADMIN')

    const response = await call('POST', '/customers', { cookie, body: body(values) })

    expect(await errorOf(response)).toMatchObject([400, { error: { code: 'VALIDATION_ERROR' } }])
  })

  it('Admin xoá được khách; sau đó xem lại: 404', async () => {
    const cookie = await cookieOf('ADMIN')
    const customer = await createOk(cookie)

    expect((await call('DELETE', `/customers/${customer.id}`, { cookie })).status).toBe(204)
    expect((await call('GET', `/customers/${customer.id}`, { cookie })).status).toBe(404)
  })
})

describe('API cài đặt', () => {
  it('Admin đặt hạn mức mặc định; khách mới nhận hạn mức đó', async () => {
    const cookie = await cookieOf('ADMIN')

    const saved = await call('PATCH', '/settings', { cookie, body: { defaultDebtLimit: 750_000 } })
    expect(saved.status).toBe(200)
    const read = await call('GET', '/settings', { cookie })

    expect(Settings.parse(await read.json())).toEqual({ defaultDebtLimit: 750_000, dailyReportHour: 21 })
    expect((await createOk(await cookieOf('USER'))).debtLimit).toBe(750_000)
  })

  it('hạn mức âm: 400', async () => {
    const cookie = await cookieOf('ADMIN')

    const response = await call('PATCH', '/settings', { cookie, body: { defaultDebtLimit: -1 } })

    expect(response.status).toBe(400)
  })
})
