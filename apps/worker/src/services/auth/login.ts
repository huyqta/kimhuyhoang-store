import { type CurrentUser, DomainError, ErrorCode, type LoginInput } from '@kimhuyhoang/shared'
import { and, eq, sql } from 'drizzle-orm'
import { runBatch } from '../../db/batch'
import { loginAttempts, sessions, users } from '../../db/schema/users'
import { rateLimitKey } from '../../lib/ip'
import { verifyPassword } from '../../lib/password'
import { hashToken, newToken } from '../../lib/session-token'
import type { Actor, ServiceDeps } from '../deps'
import { SESSION_TTL_MS } from './session'

export const LOGIN_WINDOW_MS = 15 * 60_000
const MAX_FAILED_ATTEMPTS = 5
const USER_AGENT_MAX = 256

export const toCurrentUser = ({
  userId,
  username,
  fullName,
  role,
}: Omit<Actor, 'sessionId' | 'currentStoreId'>) =>
  ({ id: userId, username, fullName, role }) satisfies CurrentUser

const wrongCredentials = () => new DomainError(ErrorCode.Unauthenticated, 'Sai tên đăng nhập hoặc mật khẩu')

// Đếm trước khi kiểm mật khẩu, trong một câu lệnh (R4): gửi đồng thời không lọt quá giới hạn.
export async function countAttempt({ db, now }: ServiceDeps, username: string, ip: string): Promise<void> {
  const time = now()
  const expired = sql`${loginAttempts.windowStartedAt} <= ${time - LOGIN_WINDOW_MS}`
  const { attempts } = await db
    .insert(loginAttempts)
    .values({ username, ip, attempts: 1, windowStartedAt: time })
    .onConflictDoUpdate({
      target: [loginAttempts.username, loginAttempts.ip],
      set: {
        attempts: sql`CASE WHEN ${expired} THEN 1 ELSE ${loginAttempts.attempts} + 1 END`,
        windowStartedAt: sql`CASE WHEN ${expired} THEN ${time} ELSE ${loginAttempts.windowStartedAt} END`,
      },
    })
    .returning({ attempts: loginAttempts.attempts })
    .get()
  if (attempts > MAX_FAILED_ATTEMPTS) {
    throw new DomainError(ErrorCode.RateLimited, 'Nhập sai mật khẩu quá nhiều lần, hãy thử lại sau 15 phút')
  }
}

export async function login(
  deps: ServiceDeps,
  { username, password }: LoginInput,
  { ip, userAgent }: { ip: string; userAgent?: string | undefined },
): Promise<{ token: string; user: CurrentUser }> {
  const attemptKey = rateLimitKey(ip)
  await countAttempt(deps, username, attemptKey)

  const { db, now } = deps
  const user = await db.select().from(users).where(eq(users.username, username)).get()
  const matches = await verifyPassword(password, user?.passwordHash)
  if (!user || !matches) throw wrongCredentials()

  const token = newToken()
  const id = await hashToken(token)
  const createdAt = now()
  const agent = userAgent?.slice(0, USER_AGENT_MAX) ?? null
  // R4: tài khoản phải vẫn hoạt động và chưa đổi mật khẩu ngay lúc ghi.
  const stillValid = sql`${users.id} = ${user.id} AND ${users.isActive} = 1
    AND ${users.passwordHash} = ${user.passwordHash}`
  const [, created] = await runBatch(db, [
    // Không tạo được phiên thì giữ bộ đếm, để người ngoài không đoán được mật khẩu đúng.
    db
      .delete(loginAttempts)
      .where(
        and(
          eq(loginAttempts.username, username),
          eq(loginAttempts.ip, attemptKey),
          sql`EXISTS (SELECT 1 FROM ${users} WHERE ${stillValid})`,
        ),
      ),
    db
      .insert(sessions)
      .select(
        sql`SELECT ${id}, ${users.id}, NULL, ${createdAt + SESSION_TTL_MS}, NULL, ${agent}, ${createdAt}
          FROM ${users} WHERE ${stillValid}`,
      )
      .returning({ id: sessions.id }),
  ])
  if (created.length === 0) throw wrongCredentials()

  return { token, user: toCurrentUser({ ...user, userId: user.id }) }
}
