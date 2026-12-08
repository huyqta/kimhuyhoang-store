import { type SQL, sql } from 'drizzle-orm'
import type { SQLiteColumn } from 'drizzle-orm/sqlite-core'

/** Các dòng đứng sau `key` khi sắp theo (time DESC, id DESC). */
export const olderThan = (
  columns: { time: SQLiteColumn; id: SQLiteColumn },
  key: { time: number; id: string },
): SQL => sql`(${columns.time}, ${columns.id}) < (${key.time}, ${key.id})`
