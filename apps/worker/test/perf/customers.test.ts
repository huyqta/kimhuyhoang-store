import { env } from 'cloudflare:workers'
import { beforeAll, describe, expect, it } from 'vitest'
import { type CustomerFilter, customerListClauses } from '../../src/db/queries/customer-list'
import { customers } from '../../src/db/schema/customers'
import { db } from '../factories/catalog'

const CUSTOMER_COUNT = 10_000
const PAGE = 51

/** Sinh thẳng trong SQL cho nhanh. */
beforeAll(async () => {
  await env.DB.prepare(
    `WITH RECURSIVE n(i) AS (VALUES (1) UNION ALL SELECT i + 1 FROM n WHERE i < ?)
     INSERT INTO customers (id, code, name, name_unaccent, phone, created_at)
     SELECT printf('c%05d', i), printf('KH%06d', i), 'Khách', printf('khach %05d', i),
       printf('09%08d', i), 0 FROM n`,
  )
    .bind(CUSTOMER_COUNT)
    .run()
})

async function measure(filter: CustomerFilter) {
  const { where, orderBy } = customerListClauses(filter)
  const { sql, params } = db
    .select({ id: customers.id, name: customers.name })
    .from(customers)
    .where(where)
    .orderBy(...orderBy)
    .limit(PAGE)
    .toSQL()
  const { results, meta } = await env.DB.prepare(sql)
    .bind(...params)
    .all()
  return { found: results.length, rowsRead: meta.rows_read }
}

describe('hiệu năng danh sách khách với 10.000 khách', () => {
  it.each<[string, CustomerFilter]>([
    ['trang đầu', {}],
    ['trang giữa', { after: { nameUnaccent: 'khach 05000', id: 'c05000' } }],
  ])('%s chỉ đọc phần cần đọc', async (_label, filter) => {
    const result = await measure(filter)

    expect(result.found).toBe(PAGE)
    expect(result.rowsRead).toBeLessThanOrEqual(200)
  })

  it.each([
    ['tên không khớp ai', 'khong co ai'],
    ['số điện thoại không khớp ai', '0000000000'],
  ])('tìm %s đọc tối đa vài dòng mỗi khách', async (_label, q) => {
    const result = await measure({ q })

    expect(result.found).toBe(0)
    expect(result.rowsRead).toBeLessThanOrEqual(CUSTOMER_COUNT * 3)
  })
})
