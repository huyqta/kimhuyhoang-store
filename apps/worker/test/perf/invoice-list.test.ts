import { env } from 'cloudflare:workers'
import { count } from 'drizzle-orm'
import { beforeAll, describe, expect, it } from 'vitest'
import { type InvoiceListFilter, invoiceListClauses } from '../../src/db/queries/invoice-list'
import { invoices } from '../../src/db/schema/sales'
import { createStore, createWarehouse, db } from '../factories/catalog'
import { rowsRead } from '../factories/documents'
import { createUser } from '../factories/users'

const INVOICE_COUNT = 30_000
const PAGE_SIZE = 50
const MINUTE = 60_000
let storeId: string
let sellerId: string

/** Hoá đơn cách nhau một phút. */
beforeAll(async () => {
  storeId = await createStore({ code: 'PERFHD' })
  const warehouseId = await createWarehouse({ storeId })
  const { id: userId } = await createUser()
  sellerId = userId
  await env.DB.prepare(
    `WITH RECURSIVE n(i) AS (VALUES (1) UNION ALL SELECT i + 1 FROM n WHERE i < ?1)
     INSERT INTO invoices (id, invoice_no, store_id, warehouse_id, type, subtotal, total, paid_cash,
       status, sold_at, created_by, created_at)
     SELECT printf('h%06d', i), printf('PERF-HD-%06d', i), ?2, ?3, 'SALE', 0, 0, 0,
       'DONE', i * ?5, ?4, i * ?5 FROM n`,
  )
    .bind(INVOICE_COUNT, storeId, warehouseId, userId, MINUTE)
    .run()
})

type Filter = Omit<InvoiceListFilter, 'storeId'>
const NEWEST: Filter = { sort: 'soldAt', order: 'desc' }

const pageRead = (filter: Filter, offset: number) => {
  const { where, orderBy } = invoiceListClauses({ ...filter, storeId })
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

const countRead = (filter: Filter) => {
  const { where } = invoiceListClauses({ ...filter, storeId })
  return rowsRead(db.select({ total: count() }).from(invoices).where(where).toSQL())
}

describe('ADR 0008: hiệu năng lịch sử bán hàng với 30.000 hoá đơn', () => {
  it.each(['desc', 'asc'] as const)('trang đầu (%s) chỉ đọc một trang', async (order) => {
    expect(await pageRead({ ...NEWEST, order }, 0)).toBeLessThanOrEqual(PAGE_SIZE * 3)
  })

  it('trang cuối và câu đếm đọc không quá hai lần số dòng', async () => {
    const total = (await pageRead(NEWEST, INVOICE_COUNT - PAGE_SIZE)) + (await countRead(NEWEST))

    expect(total).toBeLessThanOrEqual(INVOICE_COUNT * 2 + PAGE_SIZE * 3)
  })

  it('R12: trang đầu của nhân viên (chỉ hoá đơn của mình) cũng chỉ đọc một trang', async () => {
    expect(await pageRead({ ...NEWEST, onlyBy: sellerId }, 0)).toBeLessThanOrEqual(PAGE_SIZE * 3)
  })

  it('lọc một ngày chỉ đọc hoá đơn của ngày đó', async () => {
    // Ngày 02/01/1970 giờ VN chứa tối đa 1.440 hoá đơn.
    const filter: Filter = { ...NEWEST, from: '1970-01-02', to: '1970-01-02' }

    expect(await countRead(filter)).toBeLessThanOrEqual(1500)
    expect(await pageRead(filter, 0)).toBeLessThanOrEqual(PAGE_SIZE * 3)
  })
})
