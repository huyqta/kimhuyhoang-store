import { InvoiceListQuery, newUuid } from '@kimhuyhoang/shared'
import { env } from 'cloudflare:workers'
import { count } from 'drizzle-orm'
import { beforeAll, describe, expect, it } from 'vitest'
import { invoiceListClauses } from '../../src/db/queries/invoice-list'
import { invoices } from '../../src/db/schema/sales'
import { createStore, createWarehouse, db } from '../factories/catalog'
import { createUser } from '../factories/users'

const INVOICE_COUNT = 30_000
const PAGE_SIZE = 50
const MINUTE = 60_000
let storeId: string

/** Hoá đơn bán cách nhau một phút. */
beforeAll(async () => {
  storeId = await createStore({ code: `S${newUuid().slice(-8)}` })
  const warehouseId = await createWarehouse({ storeId })
  const { id: userId } = await createUser()
  await env.DB.prepare(
    `WITH RECURSIVE n(i) AS (VALUES (1) UNION ALL SELECT i + 1 FROM n WHERE i < ?1)
     INSERT INTO invoices (id, invoice_no, store_id, warehouse_id, type, subtotal, total, paid_cash,
       status, sold_at, created_by, created_at)
     SELECT printf('i%06d', i), printf('PERF-%06d', i), ?2, ?3, 'SALE', 1000, 1000, 1000, 'DONE',
       i * ?5, ?4, i * ?5 FROM n`,
  )
    .bind(INVOICE_COUNT, storeId, warehouseId, userId, MINUTE)
    .run()
})

async function rowsRead({ sql, params }: { sql: string; params: unknown[] }) {
  const { meta } = await env.DB.prepare(sql)
    .bind(...params)
    .all()
  return meta.rows_read
}

const clauses = (query: Record<string, unknown>) =>
  invoiceListClauses({ ...InvoiceListQuery.parse(query), storeId })

const pageRead = (query: Record<string, unknown>, offset: number) => {
  const { where, orderBy } = clauses(query)
  return rowsRead(
    db
      .select({ id: invoices.id })
      .from(invoices)
      .where(where)
      .orderBy(...orderBy)
      .limit(PAGE_SIZE)
      .offset(offset)
      .toSQL(),
  )
}

const countRead = (query: Record<string, unknown>) =>
  rowsRead(db.select({ total: count() }).from(invoices).where(clauses(query).where).toSQL())

describe('ADR 0008: hiệu năng lịch sử bán hàng với 30.000 hoá đơn', () => {
  it.each(['desc', 'asc'])('trang đầu (%s) chỉ đọc một trang, không sắp lại cả bảng', async (order) => {
    expect(await pageRead({ order }, 0)).toBeLessThanOrEqual(PAGE_SIZE * 3)
  })

  it('trang cuối và câu đếm đọc không quá hai lần số dòng', async () => {
    const total = (await pageRead({}, INVOICE_COUNT - PAGE_SIZE)) + (await countRead({}))

    expect(total).toBeLessThanOrEqual(INVOICE_COUNT * 2 + PAGE_SIZE * 3)
  })

  it('lọc một ngày chỉ đọc hoá đơn của ngày đó', async () => {
    // Ngày 02/01/1970 giờ VN chứa tối đa 1.440 hoá đơn.
    const query = { from: '1970-01-02', to: '1970-01-02' }

    expect(await countRead(query)).toBeLessThanOrEqual(1500 * 2)
    expect(await pageRead(query, 0)).toBeLessThanOrEqual(PAGE_SIZE * 3)
  })
})
