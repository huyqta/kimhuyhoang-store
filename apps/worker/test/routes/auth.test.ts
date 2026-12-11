import { CurrentUser, SessionList } from '@kimhuyhoang/shared'
import { env } from 'cloudflare:workers'
import { describe, expect, it } from 'vitest'
import { call, cookieFor, loginRequest as login } from '../factories/http'
import { createUser, PASSWORD } from '../factories/users'

describe('đăng nhập / đăng xuất', () => {
  it('đặt cookie sid httpOnly, Secure, SameSite=Lax; me trả người dùng; đăng xuất thì hết', async () => {
    const user = await createUser()

    const response = await login(`  ${user.username.toUpperCase()} `)

    expect(response.status).toBe(200)
    const setCookie = response.headers.get('set-cookie') ?? ''
    expect(setCookie).toMatch(/^sid=[0-9a-f]{64};/)
    for (const flag of ['HttpOnly', 'Secure', 'SameSite=Lax', 'Path=/', 'Max-Age=604800']) {
      expect(setCookie).toContain(flag)
    }
    const cookie = setCookie.split(';')[0] ?? ''

    const me = await call('GET', '/auth/me', { cookie })
    expect(CurrentUser.strict().parse(await me.json())).toMatchObject({ id: user.id })

    const logout = await call('POST', '/auth/logout', { cookie })
    expect(logout.status).toBe(204)
    expect(logout.headers.get('set-cookie')).toContain('Max-Age=0')
    expect((await call('GET', '/auth/me', { cookie })).status).toBe(401)
  })

  it('sai mật khẩu: 401, không đặt cookie; sai quá nhiều lần: 429', async () => {
    const user = await createUser()

    for (let i = 0; i < 5; i++) {
      const response = await login(user.username, 'sai')
      expect(response.status).toBe(401)
      expect(response.headers.get('set-cookie')).toBeNull()
    }
    const blocked = await login(user.username)

    expect(blocked.status).toBe(429)
    expect(await blocked.json()).toMatchObject({ error: { code: 'RATE_LIMITED' } })
  })

  it('gửi dồn từ một /64: bị chặn 429 trước khi ghi D1, địa chỉ khác không bị vạ lây', async () => {
    const send = (ip: string, body: object) =>
      call('POST', '/auth/login', { body, headers: { 'cf-connecting-ip': ip } })
    // Body thiếu trường vẫn tính vào giới hạn. Gửi tối đa 21 lần vì cửa sổ 60 giây có thể sang trang giữa chừng.
    const statuses: number[] = []
    while (statuses.length < 21 && !statuses.includes(429)) {
      statuses.push((await send(`2001:db8:69::${String(statuses.length)}`, {})).status)
    }
    expect(statuses.slice(0, 10)).toEqual(Array<number>(10).fill(400))
    expect(statuses.at(-1)).toBe(429)

    const credentials = { username: 'bi-chan-tu-ngoai', password: 'sai-mat-khau' }
    const blocked = await send('2001:db8:69::ffff', credentials)

    expect(blocked.status).toBe(429)
    expect(await blocked.json()).toMatchObject({ error: { code: 'RATE_LIMITED' } })
    const written = await env.DB.prepare('SELECT COUNT(*) AS total FROM login_attempts WHERE username = ?')
      .bind(credentials.username)
      .first<{ total: number }>()
    expect(written?.total).toBe(0)
    expect((await send('2001:db8:70::1', credentials)).status).toBe(401)
  })

  it('GET không tính vào giới hạn: trang lạ nhúng link không khoá được đăng nhập của cửa hàng', async () => {
    const headers = { 'cf-connecting-ip': '203.0.113.69' }
    for (let i = 0; i < 21; i++) {
      expect((await call('GET', '/auth/login', { headers })).status).toBe(404)
    }

    expect((await call('POST', '/auth/login', { body: {}, headers })).status).toBe(400)
  })

  it('thiếu trường: 400', async () => {
    const response = await call('POST', '/auth/login', { body: { username: 'a' } })

    expect(response.status).toBe(400)
  })

  it('request ghi từ Origin khác: 403 (chống CSRF)', async () => {
    const user = await createUser()

    const response = await call('POST', '/auth/login', {
      body: { username: user.username, password: PASSWORD },
      headers: { origin: 'https://evil.example' },
    })

    expect(response.status).toBe(403)
  })
})

describe('gia hạn trượt', () => {
  it.each([
    ['/auth/me', 200],
    ['/users/x/sessions', 403],
  ])('GET %s (%i) đặt lại cookie khi phiên được gia hạn', async (path, status) => {
    const user = await createUser()
    const cookie = await cookieFor(user.username)
    // Phiên như đã dùng từ hai ngày trước.
    await env.DB.prepare('UPDATE sessions SET expires_at = expires_at - ? WHERE user_id = ?')
      .bind(2 * 86_400_000, user.id)
      .run()

    const response = await call('GET', path, { cookie })

    expect(response.status).toBe(status)
    expect(response.headers.get('set-cookie')).toContain('Max-Age=604800')
  })
})

describe('Admin khoá tài khoản và quản lý phiên', () => {
  it('khoá tài khoản đang đăng nhập → request tiếp theo bị từ chối', async () => {
    const admin = await createUser({ role: 'ADMIN' })
    const staff = await createUser()
    const adminCookie = await cookieFor(admin.username)
    const staffCookie = await cookieFor(staff.username)
    expect((await call('GET', '/auth/me', { cookie: staffCookie })).status).toBe(200)

    const response = await call('POST', `/users/${staff.id}/deactivate`, { cookie: adminCookie })

    expect(response.status).toBe(204)
    expect((await call('GET', '/auth/me', { cookie: staffCookie })).status).toBe(401)
    const self = await call('POST', `/users/${admin.id}/deactivate`, { cookie: adminCookie })
    expect(self.status).toBe(409)
  })

  it('xem phiên rồi đăng xuất từng phiên hoặc tất cả', async () => {
    const admin = await createUser({ role: 'ADMIN' })
    const staff = await createUser()
    const cookie = await cookieFor(admin.username)
    const first = await cookieFor(staff.username)
    const second = await cookieFor(staff.username)

    const list = await call('GET', `/users/${staff.id}/sessions`, { cookie })
    const { items } = SessionList.parse(await list.json())
    expect(items).toHaveLength(2)

    const one = await call('POST', `/users/${staff.id}/sessions/${items[0]?.id ?? ''}/revoke`, { cookie })
    expect(one.status).toBe(204)
    const statuses = await Promise.all(
      [first, second].map(async (c) => (await call('GET', '/auth/me', { cookie: c })).status),
    )
    expect(statuses.sort()).toEqual([200, 401])

    const all = await call('POST', `/users/${staff.id}/sessions/revoke`, { cookie })
    expect(all.status).toBe(204)
    expect((await call('GET', '/auth/me', { cookie: first })).status).toBe(401)
    expect((await call('GET', '/auth/me', { cookie: second })).status).toBe(401)
  })
})
