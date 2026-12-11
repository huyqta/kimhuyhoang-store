import { env } from 'cloudflare:workers'
import { beforeAll, describe, expect, it } from 'vitest'
import { customerListClauses } from '../../src/db/queries/customer-list'
import { debtLedgerRows } from '../../src/db/queries/debt-ledger'
import { openDebtByStore } from '../../src/db/queries/open-invoices'
import { customers } from '../../src/db/schema/customers'
import { createStore, db } from '../factories/catalog'
import { createUser } from '../factories/users'

const CUSTOMER_COUNT = 10_000
const PAGE = 51

/** 10.000 khách đều đang nợ; mỗi khách một hoá đơn nợ, riêng khách đầu có 10.000 dòng sổ. */
beforeAll(async () => {
  const storeId = await createStore()
  const { id: userId } = await createUser()
  const warehouseId = 'w-perf'
  const series = 'WITH RECURSIVE n(i) AS (VALUES (1) UNION ALL SELECT i + 1 FROM n WHERE i < ?1)'
  await env.DB.batch([
    env.DB.prepare(`INSERT INTO warehouses (id, store_id, name) VALUES (?, ?, 'Kho')`).bind(
      warehouseId,
      storeId,
    ),
    env.DB.prepare(
      `${series} INSERT INTO customers (id, code, name, name_unaccent, debt_balance, created_at)
       SELECT printf('c%05d', i), printf('KH%06d', i), 'Khách', printf('khach %05d', i), 1000, 0 FROM n`,
    ).bind(CUSTOMER_COUNT),
    env.DB.prepare(
      `${series} INSERT INTO invoices (id, invoice_no, store_id, warehouse_id, type, customer_id,
         subtotal, discount, total, paid_cash, paid_transfer, debt_amount, status, sold_at, created_by, created_at)
       SELECT printf('i%05d', i), printf('HD%06d', i), ?2, ?3, 'SALE', printf('c%05d', i),
         1000, 0, 1000, 0, 0, 1000, 'DONE', i, ?4, i FROM n`,
    ).bind(CUSTOMER_COUNT, storeId, warehouseId, userId),
    env.DB.prepare(
      `${series} INSERT INTO customer_debt_ledger
         (id, customer_id, store_id, amount, balance_after, ref_type, ref_id, created_by, created_at)
       SELECT printf('l%05d', i), 'c00001', ?2, 1, i, 'INVOICE', printf('i%05d', i), ?3, i FROM n`,
    ).bind(CUSTOMER_COUNT, storeId, userId),
  ])
})

async function measure({ sql, params }: { sql: string; params: unknown[] }) {
  const { results, meta } = await env.DB.prepare(sql)
    .bind(...params)
    .all()
  return { found: results.length, rowsRead: meta.rows_read }
}

describe('hiệu năng công nợ với 10.000 khách', () => {
  it('trang đầu sổ công nợ của khách có 10.000 dòng chỉ đọc phần cần đọc', async () => {
    const result = await measure(debtLedgerRows(db, 'c00001', 50, 0).toSQL())

    expect(result.found).toBe(50)
    expect(result.rowsRead).toBeLessThanOrEqual(500)
  })

  it('một trang khách nợ chỉ đọc phần cần đọc', async () => {
    const { where, orderBy } = customerListClauses({ owing: true })
    const result = await measure(
      db
        .select({ id: customers.id })
        .from(customers)
        .where(where)
        .orderBy(...orderBy)
        .limit(PAGE)
        .toSQL(),
    )

    expect(result.found).toBe(PAGE)
    expect(result.rowsRead).toBeLessThanOrEqual(200)
  })

  it('hoá đơn còn nợ của một trang 200 khách tra bằng index, không quét bảng', async () => {
    const ids = Array.from({ length: 200 }, (_, i) => `c${String(i + 1).padStart(5, '0')}`)
    const query = db.all(openDebtByStore(ids))
    const { sql, params } = query.getQuery()

    const result = await measure({ sql, params })

    expect(result.found).toBe(200)
    expect(result.rowsRead).toBeLessThanOrEqual(3000)
  })
})
