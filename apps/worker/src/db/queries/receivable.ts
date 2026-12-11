import { sql } from 'drizzle-orm'
import type { Database } from '../client'
import { customers } from '../schema/customers'

/**
 * Tổng dư nợ của những khách đang nợ. Số 0 viết thẳng trong SQL: SQLite chỉ dùng partial index
 * `customers_in_debt` khi điều kiện khớp nguyên văn, không phải tham số.
 */
export const receivableQuery = (db: Database) =>
  db
    .select({ total: sql<number>`coalesce(sum(${customers.debtBalance}), 0)` })
    .from(customers)
    .where(sql`${customers.debtBalance} > 0`)
