import { DomainError, ErrorCode, type PageQuery, type SessionList } from '@kimhuyhoang/shared'
import { and, desc, eq, gt, isNull, type SQL, sql } from 'drizzle-orm'
import { runBatch } from '../../db/batch'
import { olderThan } from '../../db/queries/keyset'
import { sessions, users } from '../../db/schema/users'
import { decodeCursor, toPage } from '../../lib/cursor'
import { hashSessionToken } from '../../lib/session-token'
import { buildAuditLog } from '../audit'
import type { Actor, ServiceDeps } from '../deps'
import { workingStoreId } from '../stores'

const DAY_MS = 86_400_000
export const SESSION_TTL_MS = 7 * DAY_MS
// Gia hạn nhiều nhất một lần mỗi ngày để đỡ tốn lượt ghi D1.
const RENEW_AFTER_MS = DAY_MS

const active = (now: number) => and(isNull(sessions.revokedAt), gt(sessions.expiresAt, now))

/** null khi phiên không tồn tại, hết hạn, đã thu hồi hoặc tài khoản bị khoá. */
export async function resolveSession(
  { db, now }: ServiceDeps,
  token: string,
): Promise<{ actor: Actor; renewed: boolean } | null> {
  const sessionId = await hashSessionToken(token)
  const time = now()
  const row = await db
    .select({
      userId: users.id,
      username: users.username,
      fullName: users.fullName,
      role: users.role,
      currentStoreId: workingStoreId,
      expiresAt: sessions.expiresAt,
    })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .where(and(eq(sessions.id, sessionId), active(time), eq(users.isActive, true)))
    .get()
  if (!row) return null

  const { expiresAt, ...user } = row
  const renewed = expiresAt - time < SESSION_TTL_MS - RENEW_AFTER_MS
  if (renewed) {
    await db
      .update(sessions)
      .set({ expiresAt: time + SESSION_TTL_MS })
      .where(and(eq(sessions.id, sessionId), isNull(sessions.revokedAt)))
  }
  return { actor: { ...user, sessionId }, renewed }
}

export async function logout({ db, now }: ServiceDeps, actor: Actor): Promise<void> {
  await db.update(sessions).set({ revokedAt: now() }).where(eq(sessions.id, actor.sessionId))
}

export async function assertUserExists({ db }: ServiceDeps, userId: string): Promise<void> {
  const user = await db.select({ id: users.id }).from(users).where(eq(users.id, userId)).get()
  if (!user) throw new DomainError(ErrorCode.NotFound, 'Không tìm thấy tài khoản')
}

export async function listUserSessions(
  deps: ServiceDeps,
  userId: string,
  { limit, cursor }: PageQuery,
): Promise<SessionList> {
  await assertUserExists(deps, userId)
  const after = cursor
    ? olderThan({ time: sessions.createdAt, id: sessions.id }, decodeCursor(cursor))
    : undefined
  const rows = await deps.db
    .select({
      id: sessions.id,
      userAgent: sessions.userAgent,
      createdAt: sessions.createdAt,
      expiresAt: sessions.expiresAt,
    })
    .from(sessions)
    .where(and(eq(sessions.userId, userId), active(deps.now()), after))
    .orderBy(desc(sessions.createdAt), desc(sessions.id))
    .limit(limit + 1)
  return toPage(rows, limit, (row) => ({ time: row.createdAt, id: row.id }))
}

/** `when` sai thì không thu hồi phiên nào. */
export const buildRevokeUserSessions = ({ db, now }: ServiceDeps, userId: string, when?: SQL) =>
  db
    .update(sessions)
    .set({ revokedAt: now() })
    .where(and(eq(sessions.userId, userId), isNull(sessions.revokedAt), when))

export async function revokeUserSessions(deps: ServiceDeps, actor: Actor, userId: string): Promise<void> {
  await assertUserExists(deps, userId)
  await runBatch(deps.db, [
    buildRevokeUserSessions(deps, userId),
    buildAuditLog(deps, actor, { action: 'user.sessions.revoke', entity: 'user', entityId: userId }),
  ])
}

export async function revokeSession(
  deps: ServiceDeps,
  actor: Actor,
  { userId, sessionId }: { userId: string; sessionId: string },
): Promise<void> {
  const { db, now } = deps
  const target = and(eq(sessions.id, sessionId), eq(sessions.userId, userId), isNull(sessions.revokedAt))
  const entry = { action: 'session.revoke', entity: 'user', entityId: userId, payload: { sessionId } }
  const [, revoked] = await runBatch(db, [
    // Ghi audit trước khi thu hồi, cùng điều kiện: không có phiên phù hợp thì không ghi gì.
    buildAuditLog(deps, actor, entry, sql`EXISTS (SELECT 1 FROM ${sessions} WHERE ${target})`),
    db.update(sessions).set({ revokedAt: now() }).where(target).returning({ id: sessions.id }),
  ])
  if (revoked.length === 0) throw new DomainError(ErrorCode.NotFound, 'Không tìm thấy phiên đăng nhập')
}
