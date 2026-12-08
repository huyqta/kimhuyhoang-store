import { lte } from 'drizzle-orm'
import { runBatch } from '../../db/batch'
import { loginAttempts, sessions } from '../../db/schema/users'
import type { ServiceDeps } from '../deps'
import { LOGIN_WINDOW_MS } from './login'

/** Cron: phiên hết hạn và bộ đếm đăng nhập sai đã cũ không còn tác dụng. */
export async function cleanupExpiredAuth({ db, now }: ServiceDeps): Promise<void> {
  const time = now()
  await runBatch(db, [
    db.delete(sessions).where(lte(sessions.expiresAt, time)),
    db.delete(loginAttempts).where(lte(loginAttempts.windowStartedAt, time - LOGIN_WINDOW_MS)),
  ])
}
