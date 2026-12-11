import { env } from 'cloudflare:workers'
import { beforeAll, describe, expect, it } from 'vitest'
import { salesReportQuery, topProductsQuery } from '../../src/db/queries/sales-report'
import { db } from '../factories/catalog'

const INVOICES = 20_000
const IN_PERIOD = 500
const ITEMS = 3

/** Hai cửa hàng chia đôi hoá đơn, mỗi hoá đơn ${ITEMS} dòng; hoá đơn thứ i bán ở thời điểm i. */
beforeAll(async () => {
  await env.DB.batch([
    env.DB.prepare("INSERT INTO stores (id, code, name) VALUES ('s1', 'P1', 'Một'), ('s2', 'P2', 'Hai')"),
    env.DB.prepare("INSERT INTO warehouses (id, store_id, name) VALUES ('w1', 's1', 'Kho 1')"),
    env.DB.prepare(
      `INSERT INTO users (id, username, full_name, password_hash, role)
       VALUES ('u1', 'perf', 'Perf', 'x', 'ADMIN')`,
    ),
    env.DB.prepare(
      `WITH RECURSIVE n(i) AS (VALUES (1) UNION ALL SELECT i + 1 FROM n WHERE i < 100)
       INSERT INTO products (id, code, name, name_unaccent, unit, created_at, updated_at)
       SELECT printf('p%03d', i), printf('SP%06d', i), 'Hàng', 'hang', 'cái', 0, 0 FROM n`,
    ),
    env.DB.prepare(
      `WITH RECURSIVE n(i) AS (VALUES (1) UNION ALL SELECT i + 1 FROM n WHERE i < ?)
       INSERT INTO invoices
         (id, invoice_no, store_id, warehouse_id, type, subtotal, total, paid_cash, status, sold_at, created_by, created_at)
       SELECT printf('i%05d', i), printf('HD%05d', i), CASE WHEN i % 2 = 0 THEN 's1' ELSE 's2' END, 'w1',
         'SALE', 3000, 3000, 3000, 'DONE', i, 'u1', i FROM n`,
    ).bind(INVOICES),
    env.DB.prepare(
      `WITH RECURSIVE n(i) AS (VALUES (1) UNION ALL SELECT i + 1 FROM n WHERE i < ?)
       INSERT INTO invoice_items (id, invoice_id, product_id, quantity, unit_price, cost_price, line_total)
       SELECT invoices.id || ':' || i, invoices.id, printf('p%03d', (invoices.sold_at + i) % 100 + 1),
         1000, 1000, 700, 1000 FROM invoices, n`,
    ).bind(ITEMS),
  ])
})

async function run({ sql, params }: { sql: string; params: unknown[] }) {
  const { results, meta } = await env.DB.prepare(sql)
    .bind(...params)
    .all()
  return { found: results.length, rowsRead: meta.rows_read }
}

const range = { start: 1000, end: 1000 + IN_PERIOD }

describe(`hiệu năng báo cáo bán hàng với ${String(INVOICES)} hoá đơn`, () => {
  it.each<[string, string?]>([['mọi cửa hàng'], ['một cửa hàng', 's1']])(
    'tổng hợp (%s) chỉ đọc hoá đơn trong kỳ',
    async (_label, storeId) => {
      for (const groupBy of ['day', 'month', 'store'] as const) {
        const result = await run(salesReportQuery(db, { range, storeId }, groupBy).toSQL())

        expect(result.found).toBeGreaterThan(0)
        expect(result.rowsRead).toBeLessThanOrEqual(IN_PERIOD * ITEMS * 4)
      }
    },
  )

  it.each<[string, string?]>([['mọi cửa hàng'], ['một cửa hàng', 's1']])(
    'hàng bán chạy (%s) chỉ đọc dòng hàng của hoá đơn trong kỳ',
    async (_label, storeId) => {
      const result = await run(topProductsQuery(db, { range, storeId }).toSQL())

      expect(result.found).toBeGreaterThan(0)
      expect(result.rowsRead).toBeLessThanOrEqual(IN_PERIOD * ITEMS * 6)
    },
  )
})
