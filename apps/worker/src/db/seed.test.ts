import { env } from 'cloudflare:workers'
import { describe, expect, it } from 'vitest'
import { createDb } from './client'
import { users } from './schema/users'
import { stores, warehouses } from './schema/stores'
import { buildSeedSql } from './seed'

const db = createDb(env.DB)

const seed = (username: string) =>
  env.DB.batch(
    buildSeedSql({ username, passwordHash: "pbkdf2$1$a$b'c" }).map((query) => env.DB.prepare(query)),
  )

describe('seed dữ liệu đầu tiên', () => {
  it('tạo Admin, cửa hàng và kho mặc định; chạy lại không tạo thêm hay ghi đè', async () => {
    await seed('admin')
    await seed('someone-else')

    expect(await db.select().from(users)).toMatchObject([
      { username: 'admin', role: 'ADMIN', isActive: true, passwordHash: "pbkdf2$1$a$b'c" },
    ])
    const [store, ...otherStores] = await db.select().from(stores)
    expect(otherStores).toEqual([])
    expect(store).toMatchObject({ code: 'CH01', isActive: true })
    expect(await db.select().from(warehouses)).toMatchObject([
      { storeId: store?.id, isDefaultForStore: true, allowNegativeStock: false },
    ])
  })

  it.each(['', 'Admin', "a'b", 'có dấu'])('từ chối username %j', (username) => {
    expect(() => buildSeedSql({ username, passwordHash: 'x' })).toThrow('username')
  })
})
