import { User, UserList } from '@kimhuyhoang/shared'
import { describe, expect, it } from 'vitest'
import { createStore } from '../factories/catalog'
import { call, cookieFor, loginRequest } from '../factories/http'
import { createUser, PASSWORD } from '../factories/users'

const adminCookie = async () => cookieFor((await createUser({ role: 'ADMIN' })).username)

const newUser = (username: string, storeIds: string[] = []) => ({
  username,
  password: 'mat-khau-moi',
  fullName: 'Nhân viên qua API',
  role: 'USER',
  storeIds,
})

describe('API tài khoản', () => {
  it('R12: Admin tạo nhân viên, người đó đăng nhập và chỉ thấy cửa hàng được gán', async () => {
    const admin = await adminCookie()
    const storeId = await createStore()
    await createStore()

    const response = await call('POST', '/users', { cookie: admin, body: newUser('api.lan', [storeId]) })

    expect(response.status).toBe(201)
    expect(User.parse(await response.json()).storeIds).toEqual([storeId])
    const login = await loginRequest('api.lan', 'mat-khau-moi')
    const cookie = login.headers.get('set-cookie')?.split(';')[0] ?? ''
    const stores = await call('GET', '/auth/stores', { cookie })
    expect(await stores.json()).toMatchObject({ items: [{ id: storeId }], currentStoreId: storeId })
  })

  it('sửa, đặt lại mật khẩu, khoá rồi mở khoá', async () => {
    const admin = await adminCookie()
    const staff = await createUser()
    const path = `/users/${staff.id}`

    const patched = await call('PATCH', path, { cookie: admin, body: { fullName: 'Tên mới' } })
    const reset = await call('POST', `${path}/reset-password`, {
      cookie: admin,
      body: { password: 'mat-khau-dat-lai' },
    })
    const locked = await call('POST', `${path}/deactivate`, { cookie: admin })

    expect([patched.status, reset.status, locked.status]).toEqual([200, 204, 204])
    expect((await loginRequest(staff.username, 'mat-khau-dat-lai')).status).toBe(401)
    expect((await call('POST', `${path}/activate`, { cookie: admin })).status).toBe(204)
    expect((await loginRequest(staff.username, 'mat-khau-dat-lai')).status).toBe(200)
  })

  it('R12: danh sách không có hash mật khẩu', async () => {
    const response = await call('GET', '/users?limit=200', { cookie: await adminCookie() })

    const text = await response.text()
    expect(UserList.parse(JSON.parse(text)).items.length).toBeGreaterThan(0)
    expect(text).not.toMatch(/pbkdf2|password/i)
  })

  it('R12: nhân viên không xem, không tạo, không sửa được tài khoản', async () => {
    const staff = await createUser()
    const cookie = await cookieFor(staff.username)

    const responses = await Promise.all([
      call('GET', '/users', { cookie }),
      call('POST', '/users', { cookie, body: newUser('api.len') }),
      call('PATCH', `/users/${staff.id}`, { cookie, body: { role: 'ADMIN' } }),
    ])

    for (const response of responses) expect(response.status).toBe(403)
  })

  it('trùng tên đăng nhập: 409; mật khẩu ngắn: 400', async () => {
    const cookie = await adminCookie()
    const existing = await createUser()

    const duplicate = await call('POST', '/users', { cookie, body: newUser(existing.username) })
    const short = await call('POST', '/users', {
      cookie,
      body: { ...newUser('api.ngan'), password: '123' },
    })

    expect(duplicate.status).toBe(409)
    expect(await duplicate.json()).toMatchObject({ error: { code: 'DUPLICATE_USERNAME' } })
    expect(short.status).toBe(400)
  })
})

describe('API tự đổi mật khẩu', () => {
  const change = (cookie: string, currentPassword: string) =>
    call('POST', '/auth/change-password', {
      cookie,
      body: { currentPassword, newPassword: 'mat-khau-tiep-theo' },
    })

  it('sai mật khẩu hiện tại trả 409 chứ không phải 401, phiên vẫn còn', async () => {
    const cookie = await cookieFor((await createUser()).username)

    const response = await change(cookie, 'sai')

    expect(response.status).toBe(409)
    expect(await response.json()).toMatchObject({ error: { code: 'WRONG_CURRENT_PASSWORD' } })
    expect((await call('GET', '/auth/me', { cookie })).status).toBe(200)
  })

  it('đổi xong thì xoá cookie và phiên cũ mất hiệu lực', async () => {
    const cookie = await cookieFor((await createUser()).username)

    const response = await change(cookie, PASSWORD)

    expect(response.status).toBe(204)
    expect(response.headers.get('set-cookie')).toMatch(/^sid=;/)
    expect((await call('GET', '/auth/me', { cookie })).status).toBe(401)
  })
})
