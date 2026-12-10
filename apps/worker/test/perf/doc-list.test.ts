import { env } from 'cloudflare:workers'
import { count } from 'drizzle-orm'
import { beforeAll, describe, expect, it } from 'vitest'
import { type DocListFilter, docListClauses } from '../../src/db/queries/doc-list'
import { inventoryDocs } from '../../src/db/schema/inventory'
import { createStore, createWarehouse, db } from '../factories/catalog'
import { createUser } from '../factories/users'

const DOC_COUNT = 30_000
const PAGE_SIZE = 50
const MINUTE = 60_000
let storeId: string

/** Phiếu cách nhau một phút; loại xoay vòng nhập / xuất / nhập. */
beforeAll(async () => {
  storeId = await createStore({ code: 'PERFDOC' })
  const warehouseId = await createWarehouse({ storeId })
  const { id: userId } = await createUser({ role: 'ADMIN' })
  await env.DB.prepare(
    `WITH RECURSIVE n(i) AS (VALUES (1) UNION ALL SELECT i + 1 FROM n WHERE i < ?1)
     INSERT INTO inventory_docs (id, doc_no, store_id, type, warehouse_id, status, created_by, created_at)
     SELECT printf('d%06d', i), printf('PERF-%06d', i), ?2,
       CASE WHEN i % 3 = 0 THEN 'EXPORT' ELSE 'IMPORT' END, ?3, 'DRAFT', ?4, i * ?5 FROM n`,
  )
    .bind(DOC_COUNT, storeId, warehouseId, userId, MINUTE)
    .run()
})

async function rowsRead({ sql, params }: { sql: string; params: unknown[] }) {
  const { meta } = await env.DB.prepare(sql)
    .bind(...params)
    .all()
  return meta.rows_read
}

const pageRead = (filter: Omit<DocListFilter, 'storeId'>, offset: number) => {
  const { where, orderBy } = docListClauses({ ...filter, storeId })
  return rowsRead(
    db
      .select({ id: inventoryDocs.id })
      .from(inventoryDocs)
      .where(where)
      .orderBy(...orderBy)
      .limit(PAGE_SIZE)
      .offset(offset)
      .toSQL(),
  )
}

const countRead = (filter: Omit<DocListFilter, 'storeId'>) => {
  const { where } = docListClauses({ ...filter, storeId })
  return rowsRead(db.select({ total: count() }).from(inventoryDocs).where(where).toSQL())
}

describe('ADR 0008: hiệu năng danh sách với 30.000 phiếu', () => {
  it.each<[string, Omit<DocListFilter, 'storeId'>]>([
    ['lịch sử theo ngày', { sort: 'createdAt', order: 'desc' }],
    ['lịch sử theo số phiếu', { sort: 'docNo', order: 'asc' }],
    ['một loại phiếu theo ngày', { type: 'IMPORT', sort: 'createdAt', order: 'desc' }],
    ['một loại phiếu theo số phiếu', { type: 'IMPORT', sort: 'docNo', order: 'desc' }],
  ])('%s: trang đầu chỉ đọc một trang, không sắp lại cả bảng', async (_label, filter) => {
    expect(await pageRead(filter, 0)).toBeLessThanOrEqual(PAGE_SIZE * 3)
  })

  it('trang cuối và câu đếm đọc không quá hai lần số dòng', async () => {
    const filter = { sort: 'createdAt', order: 'desc' } as const

    const total = (await pageRead(filter, DOC_COUNT - PAGE_SIZE)) + (await countRead(filter))

    expect(total).toBeLessThanOrEqual(DOC_COUNT * 2 + PAGE_SIZE * 3)
  })

  it('lọc một ngày chỉ đọc phiếu của ngày đó', async () => {
    // Ngày 02/01/1970 giờ VN chứa tối đa 1.440 phiếu.
    const filter = { sort: 'createdAt', order: 'desc', from: '1970-01-02', to: '1970-01-02' } as const

    expect(await countRead(filter)).toBeLessThanOrEqual(1500)
    expect(await pageRead(filter, 0)).toBeLessThanOrEqual(PAGE_SIZE * 3)
  })
})
