import { DomainError, ErrorCode } from '@kimhuyhoang/shared'
import { and, eq, sql } from 'drizzle-orm'
import { runBatch } from '../../db/batch'
import { users } from '../../db/schema/users'
import { buildAuditLog } from '../audit'
import { assertUserExists, buildRevokeUserSessions } from '../auth'
import type { Actor, ServiceDeps } from '../deps'

export async function deactivateUser(deps: ServiceDeps, actor: Actor, userId: string): Promise<void> {
  // Tự khoá có thể làm mất Admin cuối cùng.
  if (userId === actor.userId) {
    throw new DomainError(ErrorCode.CannotDeactivateSelf, 'Không thể tự khoá tài khoản của mình')
  }
  await assertUserExists(deps, userId)
  // R4: hai Admin khoá lẫn nhau cùng lúc thì chỉ một bên được ghi. Người khoá khác người
  // bị khoá nên điều kiện không đổi giữa các câu trong batch.
  const actorStillAdmin = sql`EXISTS (SELECT 1 FROM users AS actor
    WHERE actor.id = ${actor.userId} AND actor.role = 'ADMIN' AND actor.is_active = 1)`
  const entry = { action: 'user.deactivate', entity: 'user', entityId: userId }
  const [locked] = await runBatch(deps.db, [
    deps.db
      .update(users)
      .set({ isActive: false })
      .where(and(eq(users.id, userId), actorStillAdmin))
      .returning({ id: users.id }),
    buildRevokeUserSessions(deps, userId, actorStillAdmin),
    buildAuditLog(deps, actor, entry, actorStillAdmin),
  ])
  if (locked.length === 0) {
    throw new DomainError(ErrorCode.Forbidden, 'Bạn không còn quyền thực hiện thao tác này')
  }
}
