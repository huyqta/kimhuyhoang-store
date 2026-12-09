import { newUuid } from '@kimhuyhoang/shared'
import { env } from 'cloudflare:workers'
import { createDb } from '../../src/db/client'
import { categories, products } from '../../src/db/schema/catalog'
import { stock } from '../../src/db/schema/stock'
import { stores, warehouses } from '../../src/db/schema/stores'

export const db = createDb(env.DB)

export async function createStore(values: Partial<typeof stores.$inferInsert> = {}) {
  const id = newUuid()
  await db.insert(stores).values({ id, code: id, name: 'Cửa hàng thử', ...values })
  return id
}

export async function createWarehouse(values: Partial<typeof warehouses.$inferInsert> = {}) {
  const id = newUuid()
  await db.insert(warehouses).values({ id, name: 'Kho thử', ...values })
  return id
}

export async function createCategory(values: Partial<typeof categories.$inferInsert> = {}) {
  const id = newUuid()
  await db.insert(categories).values({ id, name: 'Nhóm thử', nameKey: id, ...values })
  return id
}

export async function createProduct(values: Partial<typeof products.$inferInsert> = {}) {
  const id = newUuid()
  await db.insert(products).values({
    id,
    code: id,
    name: 'Hàng thử',
    nameUnaccent: 'hang thu',
    unit: 'cái',
    createdAt: 0,
    updatedAt: 0,
    ...values,
  })
  return id
}

/** Cộng/trừ tồn bằng upsert, đúng dạng câu lệnh mà service kho sẽ dùng. */
export const changeStock = (productId: string, warehouseId: string, change: number) =>
  env.DB.prepare(
    `INSERT INTO stock (product_id, warehouse_id, quantity, updated_at) VALUES (?, ?, ?, 0)
     ON CONFLICT (product_id, warehouse_id) DO UPDATE SET quantity = quantity + excluded.quantity`,
  ).bind(productId, warehouseId, change)

export const quantityOf = async (productId: string, warehouseId: string) =>
  (await db.select().from(stock)).find(
    (row) => row.productId === productId && row.warehouseId === warehouseId,
  )?.quantity
