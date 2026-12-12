import { InvoiceListQuery, newUuid } from '@kimhuyhoang/shared'
import { env } from 'cloudflare:workers'
import { count } from 'drizzle-orm'
import { beforeAll, describe, expect, it } from 'vitest'
import { invoiceListClauses, invoiceReturnColumns } from '../../src/db/queries/invoice-list'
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

describe('F5: hiệu năng cột hàng trả trên danh sách', () => {
  const LINE_COUNT = 20
  let busyStoreId: string

  /** Một trang hoá đơn ở cửa hàng riêng, mỗi hoá đơn 20 dòng và hai phiếu trả đủ các dòng. */
  beforeAll(async () => {
    busyStoreId = await createStore({ code: `S${newUuid().slice(-8)}` })
    const warehouseId = await createWarehouse({ storeId: busyStoreId })
    const { id: userId } = await createUser()
    await env.DB.prepare(
      `INSERT INTO products (id, code, name, name_unaccent, unit, sale_price, created_at, updated_at)
       WITH RECURSIVE n(i) AS (VALUES (1) UNION ALL SELECT i + 1 FROM n WHERE i < ?1)
       SELECT printf('perf-p%02d', i), printf('PERFSP%02d', i), 'Hàng đo', 'hang do', 'cái', 25, 0, 0
       FROM n`,
    )
      .bind(LINE_COUNT)
      .run()
    // k = 0 là hoá đơn bán, k = 1 và 2 là hai phiếu trả của nó.
    await env.DB.prepare(
      `INSERT INTO invoices (id, invoice_no, store_id, warehouse_id, type, original_invoice_id,
         subtotal, total, paid_cash, status, sold_at, created_by, created_at)
       WITH RECURSIVE n(i) AS (VALUES (1) UNION ALL SELECT i + 1 FROM n WHERE i < ?1)
       SELECT printf('b%02d-%d', i, k.value), printf('BUSY-%02d-%d', i, k.value), ?2, ?3,
         CASE k.value WHEN 0 THEN 'SALE' ELSE 'RETURN' END,
         CASE k.value WHEN 0 THEN NULL ELSE printf('b%02d-0', i) END,
         500, 500, 500, 'DONE', i, ?4, i
       FROM n, json_each('[0,1,2]') AS k ORDER BY i, k.value`,
    )
      .bind(PAGE_SIZE, busyStoreId, warehouseId, userId)
      .run()
    await env.DB.prepare(
      `INSERT INTO invoice_items (id, invoice_id, product_id, quantity, unit_price, cost_price,
         line_total)
       SELECT i.id || p.id, i.id, p.id, CASE i.type WHEN 'SALE' THEN 2000 ELSE 1000 END, 25, 0, 25
       FROM invoices AS i JOIN products AS p ON p.id LIKE 'perf-p%'
       WHERE i.store_id = ?1`,
    )
      .bind(busyStoreId)
      .run()
  })

  it('chỉ đọc dòng hàng và phiếu trả của hoá đơn trên trang', async () => {
    const { where, orderBy } = invoiceListClauses({
      ...InvoiceListQuery.parse({}),
      storeId: busyStoreId,
    })
    const read = await rowsRead(
      db
        .select({ id: invoices.id, ...invoiceReturnColumns })
        .from(invoices)
        .where(where)
        .orderBy(...orderBy)
        .limit(PAGE_SIZE)
        .toSQL(),
    )

    // Tuyến tính theo số dòng bán và trả của trang, không phụ thuộc số hoá đơn cả bảng.
    expect(read).toBeLessThanOrEqual(PAGE_SIZE * LINE_COUNT * 10)
  })
})
