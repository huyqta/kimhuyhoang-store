import { ErrorCode } from '@kimhuyhoang/shared'
import { eq } from 'drizzle-orm'
import { beforeAll, describe, expect, it } from 'vitest'
import { createProduct, createStore, db } from '../../../test/factories/catalog'
import { signIn, testDeps } from '../../../test/factories/users'
import { products, storePrices } from '../../db/schema/catalog'
import { auditLogs } from '../../db/schema/documents'
import type { Actor } from '../deps'
import { getProduct, getStorePrices, listProducts, setStorePrices, updateProduct } from '.'

const { deps, clock } = testDeps()
let admin: Actor
let staff: Actor
let first: string
let second: string

beforeAll(async () => {
  admin = (await signIn(deps, { role: 'ADMIN' })).actor
  staff = (await signIn(deps)).actor
  first = await createStore()
  second = await createStore()
})

const product = () => createProduct({ salePrice: 5000 })
const at = (actor: Actor, currentStoreId: string | null): Actor => ({ ...actor, currentStoreId })
const priceAt = async (id: string, storeId: string | null) =>
  (await getProduct(deps, at(staff, storeId), id)).storeSalePrice
const set = (id: string, ...prices: [storeId: string, salePrice: number | null][]) =>
  setStorePrices(deps, admin, id, {
    prices: prices.map(([storeId, salePrice]) => ({ storeId, salePrice })),
  })
const failsWith = (code: ErrorCode) => expect.objectContaining({ code }) as Error
const auditOf = async (id: string) =>
  (await db.select().from(auditLogs).where(eq(auditLogs.entityId, id))).map((row) => row.action)

describe('giá bán theo cửa hàng', () => {
  it('hai cửa hàng bán cùng món với giá khác nhau', async () => {
    const id = await product()

    await set(id, [first, 6000], [second, 7000])

    expect(await priceAt(id, first)).toBe(6000)
    expect(await priceAt(id, second)).toBe(7000)
    expect((await getStorePrices(deps, id)).items).toEqual(
      expect.arrayContaining([
        { storeId: first, salePrice: 6000 },
        { storeId: second, salePrice: 7000 },
      ]),
    )
  })

  it('không đặt giá riêng hoặc chưa chọn cửa hàng thì dùng giá chung', async () => {
    const id = await product()
    await set(id, [first, 6000])

    expect(await priceAt(id, second)).toBe(5000)
    expect(await priceAt(id, null)).toBe(5000)
  })

  it('sửa giá riêng, bỏ giá riêng, giữ nguyên cửa hàng không gửi lên', async () => {
    const id = await product()
    await set(id, [first, 6000], [second, 7000])

    await set(id, [first, 6500])
    expect(await priceAt(id, first)).toBe(6500)
    expect(await priceAt(id, second)).toBe(7000)

    await expect(set(id, [first, null])).resolves.toEqual({ items: [{ storeId: second, salePrice: 7000 }] })
    expect(await priceAt(id, first)).toBe(5000)
  })

  it('giá riêng 0đ là một giá, không phải bỏ trống', async () => {
    const id = await product()

    await set(id, [first, 0])

    expect(await priceAt(id, first)).toBe(0)
  })

  it('đổi giá chung không đụng giá riêng; response sau khi sửa trả giá của cửa hàng đang làm việc', async () => {
    const id = await product()
    await set(id, [first, 6000])

    const updated = await updateProduct(deps, at(admin, first), id, { salePrice: 8000 })

    expect(updated).toMatchObject({ salePrice: 8000, storeSalePrice: 6000 })
  })

  it('danh sách trả giá của cửa hàng đang làm việc cùng giá chung', async () => {
    const id = await createProduct({ salePrice: 5000, nameUnaccent: 'mon rieng gia' })
    await set(id, [second, 7000])

    const page = await listProducts(deps, at(staff, second), { limit: 50, status: 'all', q: 'mon rieng' })

    expect(page.items).toMatchObject([{ id, salePrice: 5000, storeSalePrice: 7000 }])
  })

  it('ghi audit và đánh dấu hàng vừa đổi', async () => {
    const id = await product()
    clock.now += 1000

    await set(id, [first, 6000])

    expect(await auditOf(id)).toEqual(['product.store_prices'])
    const row = await db.select().from(products).where(eq(products.id, id)).get()
    expect(row?.updatedAt).toBe(clock.now)
  })

  it('R2: một cửa hàng không tồn tại thì không ghi gì cả', async () => {
    const id = await product()
    await set(id, [second, 7000])

    await expect(set(id, [first, 6000], [second, null], ['khong-co', 1])).rejects.toThrow(
      failsWith(ErrorCode.NotFound),
    )

    expect((await getStorePrices(deps, id)).items).toEqual([{ storeId: second, salePrice: 7000 }])
    expect(await auditOf(id)).toHaveLength(1)
  })

  it('hàng không tồn tại: báo không tìm thấy và không để lại gì', async () => {
    await expect(set('khong-co', [first, 6000])).rejects.toThrow(failsWith(ErrorCode.NotFound))
    await expect(getStorePrices(deps, 'khong-co')).rejects.toThrow(failsWith(ErrorCode.NotFound))

    expect(await db.select().from(storePrices).where(eq(storePrices.productId, 'khong-co'))).toEqual([])
    expect(await auditOf('khong-co')).toEqual([])
  })
})
