import { type ChangePasswordInput, DomainError, ErrorCode } from '@kimhuyhoang/shared'
import { and, eq, sql } from 'drizzle-orm'
import { runBatch } from '../../db/batch'
import { loginAttempts, sessions, users } from '../../db/schema/users'
import { hashPassword, verifyPassword } from '../../lib/password'
import { buildAuditLog } from '../audit'
import type { Actor, ServiceDeps } from '../deps'
import { countAttempt } from './login'
import { buildRevokeUserSessions } from './session'

// Đứng ở chỗ của IP: giới hạn theo tài khoản, phiên bị lấy cắp đổi mạng cũng không đoán thêm được.
const ATTEMPT_KEY = 'change-password'

const signedOut = () => new DomainError(ErrorCode.Unauthenticated, 'Bạn cần đăng nhập lại')

export async function changePassword(
  deps: ServiceDeps,
  actor: Actor,
  { currentPassword, newPassword }: ChangePasswordInput,
): Promise<void> {
  await countAttempt(deps, actor.username, ATTEMPT_KEY)

  const { db, now } = deps
  const user = await db.select().from(users).where(eq(users.id, actor.userId)).get()
  if (!user) throw signedOut()
  if (!(await verifyPassword(currentPassword, user.passwordHash))) {
    throw new DomainError(ErrorCode.WrongCurrentPassword, 'Mật khẩu hiện tại không đúng')
  }

  const passwordHash = await hashPassword(newPassword)
  // R4: phiên, tài khoản và mật khẩu cũ phải còn nguyên ngay lúc ghi.
  const stillValid = sql`EXISTS (SELECT 1 FROM ${sessions} WHERE ${sessions.id} = ${actor.sessionId}
    AND ${sessions.userId} = ${actor.userId} AND ${sessions.revokedAt} IS NULL AND ${sessions.expiresAt} > ${now()})`
  // Salt ngẫu nhiên nên chỉ đúng khi câu đầu tiên của batch đã ghi.
  const changed = sql`EXISTS (SELECT 1 FROM users
    WHERE users.id = ${actor.userId} AND users.password_hash = ${passwordHash})`
  const entry = { action: 'user.password.change', entity: 'user', entityId: actor.userId }

  const [updated] = await runBatch(db, [
    db
      .update(users)
      .set({ passwordHash })
      .where(
        and(
          eq(users.id, actor.userId),
          eq(users.isActive, true),
          eq(users.passwordHash, user.passwordHash),
          stillValid,
        ),
      )
      .returning({ id: users.id }),
    buildRevokeUserSessions(deps, actor.userId, changed),
    db
      .delete(loginAttempts)
      .where(and(eq(loginAttempts.username, actor.username), eq(loginAttempts.ip, ATTEMPT_KEY), changed)),
    buildAuditLog(deps, actor, entry, changed),
  ])
  if (updated.length === 0) throw signedOut()
}
