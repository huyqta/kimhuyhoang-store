import { DomainError, ErrorCode, type ResetPasswordInput } from '@kimhuyhoang/shared'
import { and, eq } from 'drizzle-orm'
import { runBatch } from '../../db/batch'
import { users } from '../../db/schema/users'
import { hashPassword } from '../../lib/password'
import { buildAuditLog } from '../audit'
import { assertUserExists, buildRevokeUserSessions } from '../auth'
import type { Actor, ServiceDeps } from '../deps'
import { actorStillAdmin, noLongerAllowed } from './guards'

export async function resetPassword(
  deps: ServiceDeps,
  actor: Actor,
  userId: string,
  { password }: ResetPasswordInput,
): Promise<void> {
  // Đổi mật khẩu của chính mình phải đi qua đường hỏi mật khẩu hiện tại.
  if (userId === actor.userId) {
    throw new DomainError(ErrorCode.CannotModifySelf, 'Hãy dùng chức năng đổi mật khẩu của bạn')
  }
  await assertUserExists(deps, userId)
  const passwordHash = await hashPassword(password)
  const entry = { action: 'user.password.reset', entity: 'user', entityId: userId }
  const [updated] = await runBatch(deps.db, [
    deps.db
      .update(users)
      .set({ passwordHash })
      .where(and(eq(users.id, userId), actorStillAdmin(actor)))
      .returning({ id: users.id }),
    buildRevokeUserSessions(deps, userId, actorStillAdmin(actor)),
    buildAuditLog(deps, actor, entry, actorStillAdmin(actor)),
  ])
  if (updated.length === 0) throw noLongerAllowed()
}
