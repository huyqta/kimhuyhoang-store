import { env } from 'cloudflare:workers'
import { beforeAll, describe, expect, it } from 'vitest'
import { type ProductFilter, productListClauses, toFtsMatch } from '../../src/db/queries/product-list'
import { products } from '../../src/db/schema/catalog'
import { db } from '../factories/catalog'

const PRODUCT_COUNT = 10_000
const PAGE = 51

/** Sinh thẳng trong SQL cho nhanh; cứ 1.000 mặt hàng có một "ca phe". */
beforeAll(async () => {
  await env.DB.batch([
    env.DB.prepare("INSERT INTO categories (id, name, name_key) VALUES ('perf', 'Perf', 'perf')"),
    env.DB.prepare(
      `WITH RECURSIVE n(i) AS (VALUES (1) UNION ALL SELECT i + 1 FROM n WHERE i < ?)
       INSERT INTO products (id, code, name, name_unaccent, category_id, unit, min_stock, created_at, updated_at)
       SELECT printf('p%05d', i), printf('SP%06d', i), 'Hàng', printf(CASE WHEN i % 1000 = 0
         THEN 'ca phe %05d' ELSE 'hang %05d' END, i),
         CASE WHEN i % 1000 = 0 THEN 'perf' END, 'cái', 0, 0, 0 FROM n`,
    ).bind(PRODUCT_COUNT),
  ])
})

async function measure(filter: ProductFilter) {
  const { where, orderBy } = productListClauses(filter)
  const { sql, params } = db
    .select({ id: products.id })
    .from(products)
    .where(where)
    .orderBy(...orderBy)
    .limit(PAGE)
    .toSQL()
  const { results, meta } = await env.DB.prepare(sql)
    .bind(...params)
    .all()
  return { found: results.length, rowsRead: meta.rows_read }
}

describe('hiệu năng danh sách hàng với 10.000 mặt hàng', () => {
  it.each<[string, ProductFilter, number, number]>([
    ['trang đầu', { isActive: true }, PAGE, 200],
    ['trang giữa', { isActive: true, after: { nameUnaccent: 'hang 05000', id: 'p05000' } }, PAGE, 200],
    ['tìm theo tên', { isActive: true, match: toFtsMatch('ca phe') }, 10, 100],
    ['tìm theo mã', { isActive: true, match: toFtsMatch('sp000123') }, 1, 20],
    ['lọc nhóm', { isActive: true, categoryId: 'perf' }, 10, 100],
  ])('%s chỉ đọc phần cần đọc', async (_label, filter, found, maxRowsRead) => {
    const result = await measure(filter)

    expect(result.found).toBe(found)
    expect(result.rowsRead).toBeLessThanOrEqual(maxRowsRead)
  })

  it.each([
    ['Admin, mọi kho', {}],
    ['nhân viên, kho của một cửa hàng', { storeId: 'perf-store' }],
  ])('sắp hết hàng (%s) đọc tối đa vài dòng mỗi mặt hàng', async (_label, lowStock) => {
    // Không mặt hàng nào có mức tối thiểu: trường hợp phải xét hết danh mục.
    const result = await measure({ isActive: true, lowStock })

    expect(result.found).toBe(0)
    expect(result.rowsRead).toBeLessThanOrEqual(PRODUCT_COUNT * 3)
  })
})
