import { env } from 'cloudflare:workers'
import { beforeAll, describe, expect, it } from 'vitest'
import { debtMovementQuery } from '../../src/db/queries/debt-movements'
import { openDebtByAge } from '../../src/db/queries/open-invoices'
import { db } from '../factories/catalog'

const INVOICES = 20_000
const DEBTORS = 200
const IN_PERIOD = 500

/**
 * Hai cửa hàng chia đôi hoá đơn và dòng sổ; dòng thứ i ghi ở thời điểm i. Chỉ ${DEBTORS} khách đầu
 * còn nợ, mỗi người một hoá đơn nợ, phần còn lại đã trả xong.
 */
beforeAll(async () => {
  const series = 'WITH RECURSIVE n(i) AS (VALUES (1) UNION ALL SELECT i + 1 FROM n WHERE i < ?1)'
  const store = "CASE WHEN i % 2 = 0 THEN 's1' ELSE 's2' END"
  await env.DB.batch([
    env.DB.prepare("INSERT INTO stores (id, code, name) VALUES ('s1', 'P1', 'Một'), ('s2', 'P2', 'Hai')"),
    env.DB.prepare("INSERT INTO warehouses (id, store_id, name) VALUES ('w1', 's1', 'Kho 1')"),
    env.DB.prepare(
      `INSERT INTO users (id, username, full_name, password_hash, role)
       VALUES ('u1', 'perf', 'Perf', 'x', 'ADMIN')`,
    ),
    env.DB.prepare(
      `${series} INSERT INTO customers (id, code, name, name_unaccent, debt_balance, created_at)
       SELECT printf('c%05d', i), printf('KH%06d', i), 'Khách', 'khach', iif(i <= ?2, 1000, 0), 0 FROM n`,
    ).bind(INVOICES, DEBTORS),
    env.DB.prepare(
      `${series} INSERT INTO invoices (id, invoice_no, store_id, warehouse_id, type, customer_id,
         subtotal, total, debt_amount, status, sold_at, created_by, created_at)
       SELECT printf('i%05d', i), printf('HD%05d', i), ${store}, 'w1', 'SALE', printf('c%05d', i),
         1000, 1000, 1000, 'DONE', i, 'u1', i FROM n`,
    ).bind(INVOICES),
    env.DB.prepare(
      `${series} INSERT INTO customer_debt_ledger
         (id, customer_id, store_id, amount, balance_after, ref_type, ref_id, created_by, created_at)
       SELECT printf('l%05d', i), printf('c%05d', i), ${store}, 1000, 1000, 'INVOICE', printf('i%05d', i),
         'u1', i FROM n`,
    ).bind(INVOICES),
  ])
})

async function run({ sql, params }: { sql: string; params: unknown[] }) {
  const { results, meta } = await env.DB.prepare(sql)
    .bind(...params)
    .all()
  return { found: results.length, rowsRead: meta.rows_read }
}

describe(`hiệu năng báo cáo công nợ với ${String(INVOICES)} hoá đơn`, () => {
  it.each<[string, string?]>([['mọi cửa hàng'], ['một cửa hàng', 's1']])(
    'nợ phải thu (%s) chỉ đọc hoá đơn của khách đang nợ',
    async (_label, storeId) => {
      const query = openDebtByAge(db, { UP_TO_30: 100, FROM_31_TO_60: 50 }, storeId)

      const result = await run(query.toSQL())

      expect(result.found).toBeGreaterThan(0)
      expect(result.rowsRead).toBeLessThanOrEqual(DEBTORS * 15)
    },
  )

  it.each<[string, string?]>([['mọi cửa hàng'], ['một cửa hàng', 's1']])(
    'biến động nợ (%s) chỉ đọc dòng sổ trong kỳ',
    async (_label, storeId) => {
      const range = { start: 1000, end: 1000 + IN_PERIOD }

      const result = await run(debtMovementQuery(db, { range, storeId }).toSQL())

      expect(result.found).toBeGreaterThan(0)
      expect(result.rowsRead).toBeLessThanOrEqual(IN_PERIOD * 4)
    },
  )
})
