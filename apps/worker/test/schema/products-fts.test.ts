import { env } from 'cloudflare:workers'
import { eq } from 'drizzle-orm'
import { describe, expect, it } from 'vitest'
import { products } from '../../src/db/schema/catalog'
import { createProduct, db } from '../factories/catalog'

const search = async (match: string) => {
  const { results } = await env.DB.prepare(
    `SELECT p.id FROM products_fts JOIN products p ON p.rowid = products_fts.rowid
     WHERE products_fts MATCH ?`,
  )
    .bind(match)
    .all<{ id: string }>()
  return results.map((row) => row.id)
}

const integrityCheck = () =>
  env.DB.prepare("INSERT INTO products_fts (products_fts, rank) VALUES ('integrity-check', 1)").run()

describe('products_fts đồng bộ bằng trigger', () => {
  it('tìm được theo tên bỏ dấu, mã và barcode sau khi thêm', async () => {
    const id = await createProduct({ code: 'BUT01', barcode: '8930001', nameUnaccent: 'but bi do' })

    expect(await search('bi')).toEqual([id])
    expect(await search('BUT01')).toEqual([id])
    expect(await search('8930001')).toEqual([id])
  })

  it('cập nhật chỉ mục khi đổi tên và gỡ khi xoá', async () => {
    const id = await createProduct({ nameUnaccent: 'thuoc ke' })

    await db.update(products).set({ nameUnaccent: 'compa' }).where(eq(products.id, id))

    expect(await search('thuoc')).toEqual([])
    expect(await search('compa')).toEqual([id])
    await integrityCheck()

    await db.delete(products).where(eq(products.id, id))

    expect(await search('compa')).toEqual([])
    await integrityCheck()
  })
})
