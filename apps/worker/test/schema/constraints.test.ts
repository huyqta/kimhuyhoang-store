import { newUuid } from '@kimhuyhoang/shared'
import { env } from 'cloudflare:workers'
import { describe, expect, it } from 'vitest'
import { createProduct, createStore, createWarehouse } from '../factories/catalog'

const run = (query: string, ...values: unknown[]) =>
  env.DB.prepare(query)
    .bind(...values)
    .run()

const insertUser = (username: string, role: string) =>
  run(
    `INSERT INTO users (id, username, password_hash, full_name, role) VALUES (?, ?, 'x', 'Thử', ?)`,
    newUuid(),
    username,
    role,
  )

describe('ràng buộc của bảng nền tảng', () => {
  it('users.role chỉ nhận ADMIN hoặc USER', async () => {
    await insertUser('boss', 'ADMIN')
    await insertUser('staff', 'USER')

    await expect(insertUser('other', 'MANAGER')).rejects.toThrow('CHECK constraint failed')
  })

  it('username viết thường và không trùng', async () => {
    await insertUser('lan', 'USER')

    await expect(insertUser('Lan2', 'USER')).rejects.toThrow('CHECK constraint failed')
    await expect(insertUser('lan', 'USER')).rejects.toThrow('UNIQUE constraint failed')
  })

  it.each([
    ['sale_price', 1000.5],
    ['cost_price', 0.1],
    ['min_stock', 1.5],
  ])('R9: products.%s không nhận số thực', async (column, value) => {
    const product = await createProduct()

    const update = run(`UPDATE products SET ${column} = ? WHERE id = ?`, value, product)

    await expect(update).rejects.toThrow('CHECK constraint failed')
  })

  it('R9: stock.quantity và store_prices.sale_price không nhận số thực', async () => {
    const product = await createProduct()
    const store = await createStore()
    const warehouse = await createWarehouse()

    await expect(run('INSERT INTO stock VALUES (?, ?, 1.5, 0)', product, warehouse)).rejects.toThrow(
      'CHECK constraint failed',
    )
    await expect(run('INSERT INTO store_prices VALUES (?, ?, 1.5, 0)', store, product)).rejects.toThrow(
      'CHECK constraint failed',
    )
  })

  it('giá bán, giá vốn không âm', async () => {
    await expect(createProduct({ salePrice: -1 })).rejects.toThrow()
    await expect(createProduct({ costPrice: -1 })).rejects.toThrow()
  })

  it('barcode không trùng nhưng nhiều hàng được để trống', async () => {
    await createProduct({ barcode: '893000' })
    await createProduct()
    await createProduct()

    await expect(createProduct({ barcode: '893000' })).rejects.toThrow()
    await expect(createProduct({ barcode: '' })).rejects.toThrow()
  })

  it('mỗi cửa hàng chỉ một kho mặc định, kho tổng không làm mặc định', async () => {
    const store = await createStore()
    await createWarehouse({ storeId: store, isDefaultForStore: true })
    await createWarehouse({ storeId: store })

    await expect(createWarehouse({ storeId: store, isDefaultForStore: true })).rejects.toThrow()
    await expect(createWarehouse({ isDefaultForStore: true })).rejects.toThrow()
  })

  it('categories.name_key không được để trống', async () => {
    const insert = run("INSERT INTO categories (id, name) VALUES (?, 'Thiếu khoá')", newUuid())
    await expect(insert).rejects.toThrow('CATEGORY_NAME_KEY_REQUIRED')

    const id = newUuid()
    await run("INSERT INTO categories (id, name, name_key) VALUES (?, 'Đủ', 'đủ')", id)
    await expect(run("UPDATE categories SET name_key = '' WHERE id = ?", id)).rejects.toThrow(
      'CATEGORY_NAME_KEY_REQUIRED',
    )
  })

  it('khoá ngoại được kiểm tra', async () => {
    await expect(createWarehouse({ storeId: 'missing' })).rejects.toThrow()
    await expect(createProduct({ categoryId: 'missing' })).rejects.toThrow()
  })
})
