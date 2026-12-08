import { ErrorCode } from '@kimhuyhoang/shared'
import { eq } from 'drizzle-orm'
import { describe, expect, it } from 'vitest'
import { db } from '../../../test/factories/catalog'
import { sessionsOf, signIn, testDeps } from '../../../test/factories/users'
import { auditLogs } from '../../db/schema/documents'
import { users } from '../../db/schema/users'
import { resolveSession } from '../auth'
import { deactivateUser } from '.'

const userRow = (id: string) => db.select().from(users).where(eq(users.id, id)).get()
const logsOf = (id: string) => db.select().from(auditLogs).where(eq(auditLogs.entityId, id))

describe('khoá tài khoản', () => {
  it('khoá, thu hồi mọi phiên và ghi audit', async () => {
    const { deps, clock } = testDeps()
    const admin = await signIn(deps, { role: 'ADMIN' })
    const staff = await signIn(deps)

    await deactivateUser(deps, admin.actor, staff.user.id)

    expect(await userRow(staff.user.id)).toMatchObject({ isActive: false })
    expect(await sessionsOf(staff.user.id)).toMatchObject([{ revokedAt: clock.now }])
    expect(await resolveSession(deps, staff.token)).toBeNull()
    expect(await logsOf(staff.user.id)).toMatchObject([{ action: 'user.deactivate' }])
  })

  it('R2: ghi audit lỗi thì không khoá và không thu hồi phiên', async () => {
    const { deps } = testDeps()
    const admin = await signIn(deps, { role: 'ADMIN' })
    const staff = await signIn(deps)
    await db.insert(auditLogs).values({
      id: 'trung-id',
      actorId: admin.user.id,
      action: 'thu',
      entity: 'thu',
      entityId: 'thu',
      createdAt: 0,
    })
    const duplicateAuditId = { ...deps, newId: () => 'trung-id' }

    await expect(deactivateUser(duplicateAuditId, admin.actor, staff.user.id)).rejects.toThrow()

    expect(await userRow(staff.user.id)).toMatchObject({ isActive: true })
    expect(await sessionsOf(staff.user.id)).toMatchObject([{ revokedAt: null }])
    expect(await logsOf(staff.user.id)).toEqual([])
  })

  it('R4: Admin vừa bị khoá không khoá lại được người kia, luôn còn một Admin', async () => {
    const { deps } = testDeps()
    const first = await signIn(deps, { role: 'ADMIN' })
    const second = await signIn(deps, { role: 'ADMIN' })
    await deactivateUser(deps, first.actor, second.user.id)

    // Request của người thứ hai đã qua kiểm tra phiên trước khi bị khoá.
    await expect(deactivateUser(deps, second.actor, first.user.id)).rejects.toMatchObject({
      code: ErrorCode.Forbidden,
    })

    expect(await userRow(first.user.id)).toMatchObject({ isActive: true })
    expect(await resolveSession(deps, first.token)).not.toBeNull()
    expect(await logsOf(first.user.id)).toEqual([])
  })

  it('không tự khoá chính mình', async () => {
    const { deps } = testDeps()
    const admin = await signIn(deps, { role: 'ADMIN' })

    await expect(deactivateUser(deps, admin.actor, admin.user.id)).rejects.toMatchObject({
      code: ErrorCode.CannotDeactivateSelf,
    })
    expect(await userRow(admin.user.id)).toMatchObject({ isActive: true })
  })

  it('tài khoản không tồn tại: 404', async () => {
    const { deps } = testDeps()
    const admin = await signIn(deps, { role: 'ADMIN' })

    await expect(deactivateUser(deps, admin.actor, 'khong-co')).rejects.toMatchObject({
      code: ErrorCode.NotFound,
    })
  })
})
