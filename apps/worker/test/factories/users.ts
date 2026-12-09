import { newUuid } from '@kimhuyhoang/shared'
import { env } from 'cloudflare:workers'
import { eq } from 'drizzle-orm'
import { sessions, userStores, users } from '../../src/db/schema/users'
import { hashPassword } from '../../src/lib/password'
import type { Actor, ServiceDeps } from '../../src/services/deps'
import { login, resolveSession } from '../../src/services/auth'
import { db } from './catalog'

export const PASSWORD = 'mat-khau-thu'

/** Thời gian chỉ đổi khi test tự đổi `clock.now`. */
export function testDeps(start = 1_800_000_000_000) {
  const clock = { now: start }
  const deps: ServiceDeps = {
    db,
    bucket: env.BUCKET,
    now: () => clock.now,
    newId: () => newUuid(clock.now),
  }
  return { deps, clock }
}

export async function createUser(values: Partial<typeof users.$inferInsert> = {}) {
  const id = newUuid()
  const user = {
    id,
    // Bỏ gạch nối cho vừa giới hạn 32 ký tự của username.
    username: id.replaceAll('-', ''),
    passwordHash: await hashPassword(PASSWORD),
    fullName: 'Người thử',
    role: 'USER' as const,
    ...values,
  }
  await db.insert(users).values(user)
  return user
}

/** Đăng nhập thật qua service; trả mã phiên và actor. */
export async function signIn(deps: ServiceDeps, values: Partial<typeof users.$inferInsert> = {}) {
  const user = await createUser(values)
  const { token } = await login(deps, { username: user.username, password: PASSWORD }, { ip: '1.1.1.1' })
  const actor: Actor = {
    userId: user.id,
    username: user.username,
    fullName: user.fullName,
    role: user.role,
    sessionId: '',
    currentStoreId: null,
  }
  return { user, token, actor }
}

export const sessionsOf = (userId: string) => db.select().from(sessions).where(eq(sessions.userId, userId))

export const assignStores = (userId: string, ...storeIds: string[]) =>
  db.insert(userStores).values(storeIds.map((storeId) => ({ userId, storeId })))

/** Actor đúng như middleware dựng từ cookie ở request tiếp theo. */
export async function actorOf(deps: ServiceDeps, token: string): Promise<Actor> {
  const session = await resolveSession(deps, token)
  if (!session) throw new Error('Phiên không còn hiệu lực')
  return session.actor
}
