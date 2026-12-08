import { DomainError, ErrorCode } from '@kimhuyhoang/shared'
import { and, eq } from 'drizzle-orm'
import { runBatch } from '../../db/batch'
import { users } from '../../db/schema/users'
import { buildAuditLog } from '../audit'
import { assertUserExists, buildRevokeUserSessions } from '../auth'
import type { Actor, ServiceDeps } from '../deps'
import { actorStillAdmin, noLongerAllowed } from './guards'

const buildSetActive = ({ db }: ServiceDeps, actor: Actor, userId: string, isActive: boolean) =>
  db
    .update(users)
    .set({ isActive })
    .where(and(eq(users.id, userId), actorStillAdmin(actor)))
    .returning({ id: users.id })

export async function deactivateUser(deps: ServiceDeps, actor: Actor, userId: string): Promise<void> {
  // Tự khoá có thể làm mất Admin cuối cùng.
  if (userId === actor.userId) {
    throw new DomainError(ErrorCode.CannotDeactivateSelf, 'Không thể tự khoá tài khoản của mình')
  }
  await assertUserExists(deps, userId)
  const entry = { action: 'user.deactivate', entity: 'user', entityId: userId }
  const [locked] = await runBatch(deps.db, [
    buildSetActive(deps, actor, userId, false),
    buildRevokeUserSessions(deps, userId, actorStillAdmin(actor)),
    buildAuditLog(deps, actor, entry, actorStillAdmin(actor)),
  ])
  if (locked.length === 0) throw noLongerAllowed()
}

export async function activateUser(deps: ServiceDeps, actor: Actor, userId: string): Promise<void> {
  await assertUserExists(deps, userId)
  const entry = { action: 'user.activate', entity: 'user', entityId: userId }
  const [unlocked] = await runBatch(deps.db, [
    buildSetActive(deps, actor, userId, true),
    buildAuditLog(deps, actor, entry, actorStillAdmin(actor)),
  ])
  if (unlocked.length === 0) throw noLongerAllowed()
}
