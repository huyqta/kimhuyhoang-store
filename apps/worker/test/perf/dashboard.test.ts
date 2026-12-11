import { newUuid } from '@kimhuyhoang/shared'
import { env } from 'cloudflare:workers'
import { and, eq } from 'drizzle-orm'
import { beforeAll, describe, expect, it } from 'vitest'
import {
  doneWithin,
  salesSummaryColumns,
  soldBy,
  storeComparisonQuery,
} from '../../src/db/queries/daily-sales'
import { receivableQuery } from '../../src/db/queries/receivable'
import { invoices } from '../../src/db/schema/sales'
import { createStore, createWarehouse, db } from '../factories/catalog'
import { createUser } from '../factories/users'

const INVOICE_COUNT = 30_000
const CATALOG_SIZE = 10_000
const DEBTORS = 100
const MINUTE = 60_000
const DAY = 1440 * MINUTE
let storeId: string
let userId: string

/** Hoá đơn bán cách nhau một phút, tức tối đa 1.440 hoá đơn mỗi ngày. */
beforeAll(async () => {
  storeId = await createStore({ code: `S${newUuid().slice(-8)}` })
  const warehouseId = await createWarehouse({ storeId })
  userId = (await createUser()).id
  await env.DB.prepare(
    `WITH RECURSIVE n(i) AS (VALUES (1) UNION ALL SELECT i + 1 FROM n WHERE i < ?1)
     INSERT INTO invoices (id, invoice_no, store_id, warehouse_id, type, subtotal, total, paid_cash,
       status, sold_at, created_by, created_at)
     SELECT printf('i%06d', i), printf('PERF-%06d', i), ?2, ?3, 'SALE', 1000, 1000, 1000, 'DONE',
       i * ?5, ?4, i * ?5 FROM n`,
  )
    .bind(INVOICE_COUNT, storeId, warehouseId, userId, MINUTE)
    .run()
  await env.DB.batch([
    // Cứ 10 hoá đơn có một phiếu trả cùng lúc.
    env.DB.prepare(
      `INSERT INTO invoices (id, invoice_no, store_id, warehouse_id, type, original_invoice_id,
         subtotal, total, paid_cash, status, sold_at, created_by, created_at)
       SELECT 'r' || id, 'TRA-' || id, store_id, warehouse_id, 'RETURN', id, 100, 100, 100, 'DONE',
         sold_at, created_by, created_at FROM invoices WHERE rowid % 10 = 0`,
    ),
    // 10.000 khách, trong đó 100 người đang nợ.
    env.DB.prepare(
      `WITH RECURSIVE n(i) AS (VALUES (1) UNION ALL SELECT i + 1 FROM n WHERE i < ?1)
       INSERT INTO customers (id, code, name, debt_balance, created_at)
       SELECT printf('c%05d', i), printf('KH%06d', i), 'Khách', CASE WHEN i % ?2 = 0 THEN 1000 ELSE 0 END, 0
       FROM n`,
    ).bind(CATALOG_SIZE, CATALOG_SIZE / DEBTORS),
  ])
})

async function rowsRead({ sql, params }: { sql: string; params: unknown[] }) {
  const { meta } = await env.DB.prepare(sql)
    .bind(...params)
    .all()
  return meta.rows_read
}

/** Một ngày: 1.440 hoá đơn bán và 144 phiếu trả. */
const ONE_DAY = { start: DAY, end: 2 * DAY }

describe('hiệu năng màn Tổng quan', () => {
  it('doanh số một ngày chỉ đọc chứng từ của ngày đó', async () => {
    const query = db
      .select(salesSummaryColumns)
      .from(invoices)
      .where(and(eq(invoices.storeId, storeId), doneWithin(ONE_DAY), soldBy(userId)))

    // Mỗi phiếu trả đọc thêm hoá đơn gốc.
    expect(await rowsRead(query.toSQL())).toBeLessThanOrEqual(1600 * 2)
  })

  it('so sánh cửa hàng không đọc chứng từ ngoài ngày', async () => {
    expect(await rowsRead(storeComparisonQuery(db, ONE_DAY).toSQL())).toBeLessThanOrEqual(1600 * 2)
  })

  it('R11: tổng nợ chỉ đọc khách đang nợ', async () => {
    expect(await rowsRead(receivableQuery(db).toSQL())).toBeLessThanOrEqual(DEBTORS * 2)
  })
})
