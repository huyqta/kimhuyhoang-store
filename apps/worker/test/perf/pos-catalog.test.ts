import { env } from 'cloudflare:workers'
import { beforeAll, describe, expect, it } from 'vitest'
import { posCatalogQuery } from '../../src/db/queries/pos-catalog'
import { createStore, createWarehouse, db } from '../factories/catalog'

const PRODUCT_COUNT = 10_000
let storeId: string
let warehouseId: string

beforeAll(async () => {
  storeId = await createStore({ code: 'PERF' })
  warehouseId = await createWarehouse({ storeId, isDefaultForStore: true })
  const series = `WITH RECURSIVE n(i) AS (VALUES (1) UNION ALL SELECT i + 1 FROM n WHERE i < ${String(PRODUCT_COUNT)})`
  await env.DB.batch([
    env.DB.prepare(
      `${series} INSERT INTO products (id, code, name, name_unaccent, unit, created_at, updated_at)
       SELECT printf('p%05d', i), printf('SP%06d', i), 'Hàng', printf('hang %05d', i), 'cái', 0, 0 FROM n`,
    ),
    env.DB.prepare(
      `${series} INSERT INTO stock (product_id, warehouse_id, quantity, updated_at)
       SELECT printf('p%05d', i), ?, 1000, 0 FROM n`,
    ).bind(warehouseId),
    env.DB.prepare("UPDATE products SET updated_at = 100 WHERE id <= 'p00005'"),
    env.DB.prepare("UPDATE stock SET updated_at = 100 WHERE product_id > 'p09995'"),
  ])
})

async function measure(since?: number) {
  const { sql, params } = posCatalogQuery(db, { storeId, warehouseId, since }).toSQL()
  const { results, meta } = await env.DB.prepare(sql)
    .bind(...params)
    .all()
  return { found: results.length, rowsRead: meta.rows_read }
}

describe('hiệu năng danh mục bán hàng với 10.000 mặt hàng', () => {
  it('bản cập nhật chỉ đọc phần đã đổi', async () => {
    const result = await measure(50)

    expect(result.found).toBe(10)
    expect(result.rowsRead).toBeLessThanOrEqual(100)
  })

  it('tải toàn bộ đọc tối đa vài dòng mỗi mặt hàng', async () => {
    const result = await measure()

    expect(result.found).toBe(PRODUCT_COUNT)
    expect(result.rowsRead).toBeLessThanOrEqual(PRODUCT_COUNT * 4)
  })
})
