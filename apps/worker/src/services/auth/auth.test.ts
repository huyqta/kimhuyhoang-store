import { ErrorCode } from '@kimhuyhoang/shared'
import { eq } from 'drizzle-orm'
import { describe, expect, it } from 'vitest'
import { db } from '../../../test/factories/catalog'
import { createUser, PASSWORD, sessionsOf, signIn, testDeps } from '../../../test/factories/users'
import { auditLogs } from '../../db/schema/documents'
import { loginAttempts, users } from '../../db/schema/users'
import { hashToken } from '../../lib/session-token'
import {
  cleanupExpiredAuth,
  listUserSessions,
  login,
  logout,
  resolveSession,
  revokeSession,
  revokeUserSessions,
} from '.'

const DAY = 86_400_000
const MINUTE = 60_000
const meta = { ip: '2.2.2.2' }
const wrongCredentials = { code: ErrorCode.Unauthenticated, message: 'Sai tên đăng nhập hoặc mật khẩu' }

describe('đăng nhập', () => {
  it('đúng mật khẩu: tạo phiên 7 ngày, DB chỉ lưu hash của mã phiên', async () => {
    const { deps, clock } = testDeps()
    const user = await createUser()

    const result = await login(
      deps,
      { username: user.username, password: PASSWORD },
      { ...meta, userAgent: 'x'.repeat(500) },
    )

    expect(result.user).toEqual({
      id: user.id,
      username: user.username,
      fullName: user.fullName,
      role: 'USER',
    })
    const [session] = await sessionsOf(user.id)
    expect(session).toMatchObject({
      id: await hashToken(result.token),
      expiresAt: clock.now + 7 * DAY,
      revokedAt: null,
    })
    expect(session?.userAgent).toHaveLength(256)
  })

  it('sai mật khẩu, không có tài khoản, tài khoản bị khoá: cùng một thông báo', async () => {
    const { deps } = testDeps()
    const user = await createUser()
    const locked = await createUser({ isActive: false })

    for (const input of [
      { username: user.username, password: 'sai' },
      { username: 'khong-co', password: PASSWORD },
      { username: locked.username, password: PASSWORD },
    ]) {
      await expect(login(deps, input, meta)).rejects.toMatchObject(wrongCredentials)
    }
    expect(await sessionsOf(locked.id)).toEqual([])
  })

  it.each([
    ['khoá tài khoản', { isActive: false }],
    ['đổi mật khẩu', { passwordHash: 'hash-moi' }],
  ])('R4: %s chen giữa lúc kiểm mật khẩu và lúc ghi thì không có phiên', async (_, change) => {
    const { deps } = testDeps()
    const user = await createUser()
    const changeBeforeWrite = {
      ...deps,
      // Chạy thay đổi ngay trước batch ghi phiên, tức sau khi service đã đọc tài khoản.
      db: new Proxy(deps.db, {
        get(target, key, receiver) {
          if (key !== 'batch') return Reflect.get(target, key, receiver) as unknown
          return async (statements: Parameters<typeof target.batch>[0]) => {
            await target.update(users).set(change).where(eq(users.id, user.id))
            return target.batch(statements)
          }
        },
      }),
    }

    await expect(
      login(changeBeforeWrite, { username: user.username, password: PASSWORD }, meta),
    ).rejects.toMatchObject(wrongCredentials)
    expect(await sessionsOf(user.id)).toEqual([])
  })

  it('tài khoản bị khoá: mật khẩu đúng không xoá bộ đếm', async () => {
    const { deps } = testDeps()
    const locked = await createUser({ isActive: false })
    const attempt = () => login(deps, { username: locked.username, password: PASSWORD }, meta)

    for (let i = 0; i < 5; i++) await expect(attempt()).rejects.toMatchObject(wrongCredentials)

    await expect(attempt()).rejects.toMatchObject({ code: ErrorCode.RateLimited })
  })

  it('quá 5 lần sai trong 15 phút thì chặn cả mật khẩu đúng, hết 15 phút thì mở', async () => {
    const { deps, clock } = testDeps()
    const user = await createUser()
    const attempt = (password: string, ip = meta.ip) =>
      login(deps, { username: user.username, password }, { ip })

    for (let i = 0; i < 5; i++) await expect(attempt('sai')).rejects.toMatchObject(wrongCredentials)
    await expect(attempt(PASSWORD)).rejects.toMatchObject({ code: ErrorCode.RateLimited })
    // Đếm theo username + IP: IP khác không bị vạ lây.
    await expect(attempt(PASSWORD, '3.3.3.3')).resolves.toHaveProperty('token')

    clock.now += 15 * MINUTE
    await expect(attempt(PASSWORD)).resolves.toHaveProperty('token')
  })

  it('IPv6 cùng /64 dùng chung bộ đếm, /64 khác đếm riêng', async () => {
    const { deps } = testDeps()
    const user = await createUser()
    const attempt = (password: string, ip: string) =>
      login(deps, { username: user.username, password }, { ip })

    for (const host of ['1', '2', '3', '4', '5']) {
      await expect(attempt('sai', `2001:db8:1:2::${host}`)).rejects.toMatchObject(wrongCredentials)
    }

    await expect(attempt(PASSWORD, '2001:db8:1:2:a:b:c:d')).rejects.toMatchObject({
      code: ErrorCode.RateLimited,
    })
    await expect(attempt(PASSWORD, '2001:db8:1:3::1')).resolves.toHaveProperty('token')
  })

  it('đăng nhập đúng từ địa chỉ khác trong cùng /64 cũng xoá bộ đếm sai', async () => {
    const { deps } = testDeps()
    const user = await createUser()
    const attempt = (password: string, ip: string) =>
      login(deps, { username: user.username, password }, { ip })

    await expect(attempt('sai', '2001:db8:1:2::1')).rejects.toThrow()
    await attempt(PASSWORD, '2001:db8:1:2::2')

    const rows = await db.select().from(loginAttempts).where(eq(loginAttempts.username, user.username))
    expect(rows).toEqual([])
  })

  it('đăng nhập đúng thì xoá bộ đếm sai', async () => {
    const { deps } = testDeps()
    const user = await createUser()
    const attempt = (password: string) => login(deps, { username: user.username, password }, meta)

    await expect(attempt('sai')).rejects.toThrow()
    await attempt(PASSWORD)

    const rows = await db.select().from(loginAttempts).where(eq(loginAttempts.username, user.username))
    expect(rows).toEqual([])
  })

  it('R4: các lần sai đồng thời vẫn bị đếm đủ', async () => {
    const { deps } = testDeps()

    const results = await Promise.allSettled(
      Array.from({ length: 8 }, () => login(deps, { username: 'dong-thoi', password: 'sai' }, meta)),
    )

    const codes = results.map((r) => (r.status === 'rejected' ? (r.reason as { code: string }).code : 'ok'))
    expect(codes.filter((code) => code === ErrorCode.RateLimited)).toHaveLength(3)
  })
})

describe('kiểm tra phiên', () => {
  it('phiên hợp lệ trả actor', async () => {
    const { deps } = testDeps()
    const { user, token } = await signIn(deps)

    const session = await resolveSession(deps, token)

    expect(session).toMatchObject({ renewed: false, actor: { userId: user.id, role: 'USER' } })
  })

  it('mã lạ, hết hạn, đã đăng xuất, tài khoản bị khoá đều bị từ chối', async () => {
    const { deps, clock } = testDeps()
    const expired = await signIn(deps)
    const loggedOut = await signIn(deps)
    const locked = await signIn(deps)

    const session = await resolveSession(deps, loggedOut.token)
    if (!session) throw new Error('phải có phiên')
    await logout(deps, session.actor)
    await db.update(users).set({ isActive: false }).where(eq(users.id, locked.user.id))

    expect(await resolveSession(deps, 'khong-co')).toBeNull()
    expect(await resolveSession(deps, loggedOut.token)).toBeNull()
    expect(await resolveSession(deps, locked.token)).toBeNull()
    clock.now += 7 * DAY
    expect(await resolveSession(deps, expired.token)).toBeNull()
  })

  it('gia hạn trượt: chỉ ghi lại khi đã qua hơn một ngày', async () => {
    const { deps, clock } = testDeps()
    const { user, token } = await signIn(deps)
    const start = clock.now

    clock.now = start + DAY
    expect(await resolveSession(deps, token)).toMatchObject({ renewed: false })
    clock.now = start + DAY + 1
    expect(await resolveSession(deps, token)).toMatchObject({ renewed: true })

    const [session] = await sessionsOf(user.id)
    expect(session?.expiresAt).toBe(clock.now + 7 * DAY)
  })
})

describe('Admin quản lý phiên', () => {
  it('liệt kê phiên còn hiệu lực, mới nhất trước', async () => {
    const { deps, clock } = testDeps()
    const { user } = await signIn(deps)
    clock.now += MINUTE
    await login(deps, { username: user.username, password: PASSWORD }, meta)

    const { items, nextCursor } = await listUserSessions(deps, user.id, { limit: 50 })

    expect(items.map((item) => item.createdAt)).toEqual([clock.now, clock.now - MINUTE])
    expect(nextCursor).toBeNull()
  })

  it('phân trang bằng cursor: đủ mọi phiên, không lặp, kể cả phiên tạo cùng lúc', async () => {
    const { deps, clock } = testDeps()
    const { user } = await signIn(deps)
    const again = () => login(deps, { username: user.username, password: PASSWORD }, meta)
    await again()
    clock.now += MINUTE
    await again()

    const seen: string[] = []
    let cursor: string | undefined
    do {
      const page = await listUserSessions(deps, user.id, { limit: 1, cursor })
      seen.push(...page.items.map((item) => item.id))
      cursor = page.nextCursor ?? undefined
    } while (cursor)

    const all = await sessionsOf(user.id)
    expect(seen).toHaveLength(3)
    expect(new Set(seen)).toEqual(new Set(all.map((session) => session.id)))
  })

  it('đăng xuất một phiên và ghi audit; làm lại lần nữa là 404, không ghi thêm', async () => {
    const { deps } = testDeps()
    const admin = await signIn(deps, { role: 'ADMIN' })
    const staff = await signIn(deps)
    const sessionId = await hashToken(staff.token)

    await revokeSession(deps, admin.actor, { userId: staff.user.id, sessionId })

    expect(await resolveSession(deps, staff.token)).toBeNull()
    await expect(
      revokeSession(deps, admin.actor, { userId: staff.user.id, sessionId }),
    ).rejects.toMatchObject({ code: ErrorCode.NotFound })
    const logs = await db.select().from(auditLogs).where(eq(auditLogs.entityId, staff.user.id))
    expect(logs).toMatchObject([{ actorId: admin.user.id, action: 'session.revoke' }])
  })

  it('không đăng xuất được phiên bằng id của tài khoản khác', async () => {
    const { deps } = testDeps()
    const admin = await signIn(deps, { role: 'ADMIN' })
    const staff = await signIn(deps)
    const other = await createUser()
    const sessionId = await hashToken(staff.token)

    await expect(revokeSession(deps, admin.actor, { userId: other.id, sessionId })).rejects.toMatchObject({
      code: ErrorCode.NotFound,
    })
    expect(await resolveSession(deps, staff.token)).not.toBeNull()
  })

  it('đăng xuất mọi phiên của một tài khoản và ghi audit', async () => {
    const { deps } = testDeps()
    const admin = await signIn(deps, { role: 'ADMIN' })
    const staff = await signIn(deps)

    await revokeUserSessions(deps, admin.actor, staff.user.id)

    expect(await resolveSession(deps, staff.token)).toBeNull()
    expect(await resolveSession(deps, admin.token)).not.toBeNull()
    const logs = await db.select().from(auditLogs).where(eq(auditLogs.entityId, staff.user.id))
    expect(logs).toMatchObject([{ action: 'user.sessions.revoke' }])
  })

  it('tài khoản không tồn tại: 404', async () => {
    const { deps } = testDeps()
    const admin = await signIn(deps, { role: 'ADMIN' })
    const notFound = { code: ErrorCode.NotFound }

    await expect(listUserSessions(deps, 'khong-co', { limit: 50 })).rejects.toMatchObject(notFound)
    await expect(revokeUserSessions(deps, admin.actor, 'khong-co')).rejects.toMatchObject(notFound)
  })
})

describe('cron dọn dẹp', () => {
  it('xoá phiên hết hạn và bộ đếm sai đã cũ, giữ phần còn hiệu lực', async () => {
    const { deps, clock } = testDeps()
    const old = await signIn(deps)
    await expect(login(deps, { username: 'cu', password: 'sai' }, meta)).rejects.toThrow()
    clock.now += 7 * DAY
    const fresh = await signIn(deps)
    await expect(login(deps, { username: 'moi', password: 'sai' }, meta)).rejects.toThrow()

    await cleanupExpiredAuth(deps)

    expect(await sessionsOf(old.user.id)).toEqual([])
    expect(await sessionsOf(fresh.user.id)).toHaveLength(1)
    const names = (await db.select().from(loginAttempts)).map((row) => row.username)
    expect(names).toContain('moi')
    expect(names).not.toContain('cu')
  })
})
