import { ErrorCode } from '@kimhuyhoang/shared'
import { eq } from 'drizzle-orm'
import { describe, expect, it } from 'vitest'
import { db } from '../../../test/factories/catalog'
import { actorOf, PASSWORD, sessionsOf, signIn, testDeps } from '../../../test/factories/users'
import { auditLogs } from '../../db/schema/documents'
import { users } from '../../db/schema/users'
import { changePassword, login, logout } from '.'

const NEXT = 'mat-khau-tiep-theo'
const logsOf = (id: string) => db.select().from(auditLogs).where(eq(auditLogs.entityId, id))
const hashOf = async (id: string) =>
  (await db.select().from(users).where(eq(users.id, id)).get())?.passwordHash

async function setup() {
  const { deps, clock } = testDeps()
  const staff = await signIn(deps)
  const actor = await actorOf(deps, staff.token)
  const signInWith = (password: string) =>
    login(deps, { username: staff.user.username, password }, { ip: '1.1.1.1' })
  return { deps, clock, staff, actor, signInWith }
}

describe('tự đổi mật khẩu', () => {
  it('đổi xong thì mọi phiên bị thu hồi, chỉ mật khẩu mới đăng nhập được', async () => {
    const { deps, clock, staff, actor, signInWith } = await setup()
    await signInWith(PASSWORD)

    await changePassword(deps, actor, { currentPassword: PASSWORD, newPassword: NEXT })

    const sessions = await sessionsOf(staff.user.id)
    expect(sessions.map((session) => session.revokedAt)).toEqual([clock.now, clock.now])
    await expect(signInWith(PASSWORD)).rejects.toMatchObject({ code: ErrorCode.Unauthenticated })
    await expect(signInWith(NEXT)).resolves.toBeDefined()
    expect(await logsOf(staff.user.id)).toMatchObject([{ action: 'user.password.change', payload: null }])
  })

  it('sai mật khẩu hiện tại: không đổi gì; sai quá 5 lần thì bị chặn tạm', async () => {
    const { deps, staff, actor } = await setup()
    const before = await hashOf(staff.user.id)
    const wrong = () => changePassword(deps, actor, { currentPassword: 'sai', newPassword: NEXT })

    for (let attempt = 0; attempt < 5; attempt++) {
      await expect(wrong()).rejects.toMatchObject({ code: ErrorCode.WrongCurrentPassword })
    }
    await expect(
      changePassword(deps, actor, { currentPassword: PASSWORD, newPassword: NEXT }),
    ).rejects.toMatchObject({ code: ErrorCode.RateLimited })
    expect(await hashOf(staff.user.id)).toBe(before)
    expect(await sessionsOf(staff.user.id)).toMatchObject([{ revokedAt: null }])
  })

  it('R4: phiên đã bị đăng xuất giữa chừng thì không đổi được', async () => {
    const { deps, staff, actor } = await setup()
    const before = await hashOf(staff.user.id)
    await logout(deps, actor)

    const change = changePassword(deps, actor, { currentPassword: PASSWORD, newPassword: NEXT })

    await expect(change).rejects.toMatchObject({ code: ErrorCode.Unauthenticated })
    expect(await hashOf(staff.user.id)).toBe(before)
    expect(await logsOf(staff.user.id)).toEqual([])
  })

  it('R4: tài khoản vừa bị khoá thì không đổi được', async () => {
    const { deps, staff, actor } = await setup()
    const before = await hashOf(staff.user.id)
    await db.update(users).set({ isActive: false }).where(eq(users.id, staff.user.id))

    const change = changePassword(deps, actor, { currentPassword: PASSWORD, newPassword: NEXT })

    await expect(change).rejects.toMatchObject({ code: ErrorCode.Unauthenticated })
    expect(await hashOf(staff.user.id)).toBe(before)
    expect(await logsOf(staff.user.id)).toEqual([])
  })

  it('R2: ghi audit lỗi thì không đổi mật khẩu và không thu hồi phiên', async () => {
    const { deps, staff, actor } = await setup()
    const before = await hashOf(staff.user.id)
    const id = 'audit-trung-2'
    await db
      .insert(auditLogs)
      .values({ id, actorId: staff.user.id, action: 'thu', entity: 'thu', entityId: 'thu', createdAt: 0 })

    const change = changePassword({ ...deps, newId: () => id }, actor, {
      currentPassword: PASSWORD,
      newPassword: NEXT,
    })

    await expect(change).rejects.toThrow()
    expect(await hashOf(staff.user.id)).toBe(before)
    expect(await sessionsOf(staff.user.id)).toMatchObject([{ revokedAt: null }])
  })
})
