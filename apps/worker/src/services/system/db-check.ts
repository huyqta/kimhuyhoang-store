import type { DbCheck } from '@kimhuyhoang/shared'
import { eq, sql } from 'drizzle-orm'
import { systemChecks } from '../../db/schema/system'
import type { ServiceDeps } from '../deps'

const CHECK_NAME = 'd1'

const columns = { count: systemChecks.count, checkedAt: systemChecks.checkedAt }

export async function readDbCheck({ db }: Pick<ServiceDeps, 'db'>): Promise<DbCheck> {
  const row = await db.select(columns).from(systemChecks).where(eq(systemChecks.name, CHECK_NAME)).get()
  return row ?? { count: 0, checkedAt: null }
}

export async function recordDbCheck({ db, now }: Pick<ServiceDeps, 'db' | 'now'>): Promise<DbCheck> {
  // Một câu lệnh duy nhất, count cộng trong SQL: ghi đồng thời không mất lượt.
  return db
    .insert(systemChecks)
    .values({ name: CHECK_NAME, count: 1, checkedAt: now() })
    .onConflictDoUpdate({
      target: systemChecks.name,
      set: { count: sql`${systemChecks.count} + 1`, checkedAt: sql`excluded.checked_at` },
    })
    .returning(columns)
    .get()
}
