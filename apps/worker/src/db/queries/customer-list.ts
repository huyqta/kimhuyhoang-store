import { normalizePhone, normalizeVietnamese } from '@kimhuyhoang/shared'
import { and, asc, desc, eq, gt, or, sql } from 'drizzle-orm'
import type { Database } from '../client'
import { customers } from '../schema/customers'

export interface CustomerFilter {
  /** Chữ người dùng gõ: tên (không cần dấu), một phần số điện thoại, hoặc đúng mã khách. */
  q?: string | undefined
  /** Chỉ khách còn dư nợ. */
  owing?: boolean
  /** Dòng cuối của trang trước. */
  after?: { id: string; nameUnaccent: string } | undefined
}

// `instr` thay vì LIKE: không phải escape `%`, `_` người dùng gõ. Khớp giữa chuỗi không dùng được
// index nên tìm kiếm có thể quét hết bảng; chấp nhận được vì khách của gia đình chỉ cỡ vài nghìn.
function matches(q: string) {
  const phone = normalizePhone(q)
  return or(
    sql`instr(${customers.nameUnaccent}, ${normalizeVietnamese(q)}) > 0`,
    eq(customers.code, q.toUpperCase()),
    /^\d+$/.test(phone) ? sql`instr(${customers.phone}, ${phone}) > 0` : undefined,
  )
}

/**
 * Khách đang nợ, nợ nhiều nhất trước. Số 0 viết thẳng trong SQL để dùng được partial index
 * `customers_in_debt`.
 */
export const topDebtorsQuery = (db: Database, limit: number) =>
  db
    .select({ name: customers.name, debtBalance: customers.debtBalance })
    .from(customers)
    .where(sql`${customers.debtBalance} > 0`)
    .orderBy(desc(customers.debtBalance))
    .limit(limit)

export function customerListClauses({ q, owing, after }: CustomerFilter) {
  return {
    where: and(
      q ? matches(q) : undefined,
      owing ? gt(customers.debtBalance, 0) : undefined,
      after
        ? sql`(${customers.nameUnaccent}, ${customers.id}) > (${after.nameUnaccent}, ${after.id})`
        : undefined,
    ),
    orderBy: [asc(customers.nameUnaccent), asc(customers.id)],
  }
}
