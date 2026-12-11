import { env } from 'cloudflare:workers'
import { eq } from 'drizzle-orm'
import { beforeAll, describe, expect, it } from 'vitest'
import {
  lowStockClauses,
  lowStockCountQuery,
  type StockReportFilter,
  stockLineClauses,
  stockWarehouse,
} from '../../src/db/queries/stock-report'
import { products } from '../../src/db/schema/catalog'
import { stock } from '../../src/db/schema/stock'
import { warehouses } from '../../src/db/schema/stores'
import { db } from '../factories/catalog'

const PRODUCT_COUNT = 10_000
const PAGE = 201

/** Mỗi mặt hàng có tồn ở một trong hai kho của hai cửa hàng; một nửa thuộc nhóm "perf". */
beforeAll(async () => {
  await env.DB.batch([
    env.DB.prepare("INSERT INTO stores (id, code, name) VALUES ('s1', 'P1', 'Một'), ('s2', 'P2', 'Hai')"),
    env.DB.prepare(
      "INSERT INTO warehouses (id, store_id, name) VALUES ('w1', 's1', 'Kho 1'), ('w2', 's2', 'Kho 2')",
    ),
    env.DB.prepare("INSERT INTO categories (id, name, name_key) VALUES ('perf', 'Perf', 'perf')"),
    env.DB.prepare(
      `WITH RECURSIVE n(i) AS (VALUES (1) UNION ALL SELECT i + 1 FROM n WHERE i < ?)
       INSERT INTO products (id, code, name, name_unaccent, category_id, unit, min_stock, created_at, updated_at)
       SELECT printf('p%05d', i), printf('SP%06d', i), 'Hàng', 'hang',
         CASE WHEN i % 2 = 0 THEN 'perf' END, 'cái', 5000, 0, 0 FROM n`,
    ).bind(PRODUCT_COUNT),
    env.DB.prepare(
      `INSERT INTO stock (product_id, warehouse_id, quantity, updated_at)
       SELECT id, CASE WHEN rowid % 4 < 2 THEN 'w1' ELSE 'w2' END, 1000, 0 FROM products`,
    ),
  ])
})

async function run({ sql, params }: { sql: string; params: unknown[] }) {
  const { results, meta } = await env.DB.prepare(sql)
    .bind(...params)
    .all()
  return { found: results.length, rowsRead: meta.rows_read }
}

function stockPage(filter: StockReportFilter, after?: { productId: string; warehouseId: string }) {
  const { where, orderBy } = stockLineClauses(filter, after)
  return run(
    db
      .select({ id: stock.productId })
      .from(stock)
      .innerJoin(products, eq(products.id, stock.productId))
      .innerJoin(warehouses, stockWarehouse)
      .where(where)
      .orderBy(...orderBy)
      .limit(PAGE)
      .toSQL(),
  )
}

function lowStockPage(filter: StockReportFilter) {
  const { where, orderBy } = lowStockClauses(filter)
  return run(
    db
      .select({ id: products.id })
      .from(products)
      .where(where)
      .orderBy(...orderBy)
      .limit(PAGE)
      .toSQL(),
  )
}

describe('hiệu năng báo cáo tồn kho với 10.000 mặt hàng', () => {
  it.each<[string, StockReportFilter, { productId: string; warehouseId: string }?]>([
    ['trang đầu', {}],
    ['trang giữa', {}, { productId: 'p05000', warehouseId: 'w1' }],
    ['lọc cửa hàng', { storeId: 's1' }],
    ['lọc kho', { warehouseId: 'w1' }],
    ['lọc kho, trang giữa', { warehouseId: 'w1' }, { productId: 'p05000', warehouseId: 'w1' }],
  ])('%s chỉ đọc phần cần đọc', async (_label, filter, after) => {
    const result = await stockPage(filter, after)

    expect(result.found).toBe(PAGE)
    expect(result.rowsRead).toBeLessThanOrEqual(PAGE * 8)
  })

  it('lọc nhóm hàng đọc tối đa vài dòng mỗi mặt hàng của nhóm', async () => {
    const result = await stockPage({ categoryId: 'perf' })

    expect(result.found).toBe(PAGE)
    expect(result.rowsRead).toBeLessThanOrEqual(PRODUCT_COUNT * 3)
  })

  it.each<[string, StockReportFilter]>([
    ['mọi kho', {}],
    ['một cửa hàng', { storeId: 's1' }],
    ['một kho', { warehouseId: 'w1' }],
  ])('hàng dưới tối thiểu (%s) chỉ đọc phần của một trang', async (_label, filter) => {
    const result = await lowStockPage(filter)

    expect(result.found).toBe(PAGE)
    expect(result.rowsRead).toBeLessThanOrEqual(PAGE * 8)
  })

  it('đếm hàng sắp hết cho màn Tổng quan đọc tối đa vài dòng mỗi mặt hàng', async () => {
    const result = await run(lowStockCountQuery(db, {}).toSQL())

    expect(result.rowsRead).toBeLessThanOrEqual(PRODUCT_COUNT * 3)
  })
})
