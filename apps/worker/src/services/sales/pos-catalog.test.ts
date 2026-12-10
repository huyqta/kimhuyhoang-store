import { ErrorCode, newUuid } from '@kimhuyhoang/shared'
import { eq } from 'drizzle-orm'
import { beforeEach, describe, expect, it } from 'vitest'
import { changeStock, createProduct, createStore, createWarehouse, db } from '../../../test/factories/catalog'
import { testDeps } from '../../../test/factories/users'
import { products, storePrices } from '../../db/schema/catalog'
import { stock } from '../../db/schema/stock'
import type { Actor } from '../deps'
import { getPosCatalog } from '.'

const { deps, clock } = testDeps()

let storeId: string
let warehouseId: string
let staff: Actor

beforeEach(async () => {
  storeId = await createStore({ code: `S${newUuid().slice(-8)}` })
  warehouseId = await createWarehouse({ storeId, isDefaultForStore: true })
  staff = {
    userId: 'u',
    username: 'u',
    fullName: 'Nhân viên',
    role: 'USER',
    sessionId: '',
    currentStoreId: storeId,
  }
})

const find = async (id: string, since?: number) =>
  (await getPosCatalog(deps, staff, { since })).items.find((item) => item.id === id)

describe('getPosCatalog', () => {
  it('trả thông tin gọn của hàng đang bán, kèm tồn ở kho bán hàng', async () => {
    const id = await createProduct({
      barcode: newUuid(),
      name: 'Bút bi',
      nameUnaccent: 'but bi',
      salePrice: 5000,
    })
    await changeStock(id, warehouseId, 12_000).run()

    const catalog = await getPosCatalog(deps, staff, {})

    expect(catalog.warehouseId).toBe(warehouseId)
    expect(catalog.items.find((item) => item.id === id)).toMatchObject({
      name: 'Bút bi',
      nameUnaccent: 'but bi',
      unit: 'cái',
      price: 5000,
      stock: 12_000,
      isActive: true,
    })
  })

  it('R12: giá và tồn là của cửa hàng trong phiên, không lộ giá vốn', async () => {
    const id = await createProduct({ salePrice: 5000, costPrice: 3000 })
    const otherStore = await createStore({ code: `O${newUuid().slice(-8)}` })
    const otherWarehouse = await createWarehouse({ storeId: otherStore, isDefaultForStore: true })
    await db.insert(storePrices).values([
      { storeId, productId: id, salePrice: 5500, updatedAt: 0 },
      { storeId: otherStore, productId: id, salePrice: 9999, updatedAt: 0 },
    ])
    await changeStock(id, otherWarehouse, 7000).run()

    const item = await find(id)

    expect(item).toMatchObject({ price: 5500, stock: 0 })
    expect(Object.keys(item ?? {})).not.toContain('costPrice')
  })

  it('R10: hàng ngừng kinh doanh không có trong danh mục', async () => {
    const id = await createProduct({ isActive: false })

    expect(await find(id)).toBeUndefined()
  })

  it('có since: chỉ trả hàng đổi thông tin hoặc đổi tồn từ mốc đó', async () => {
    const untouched = await createProduct()
    const edited = await createProduct()
    const sold = await createProduct()
    await changeStock(sold, warehouseId, 5000).run()
    const { syncedAt } = await getPosCatalog(deps, staff, {})
    clock.now += 600_000
    await db.update(products).set({ updatedAt: clock.now }).where(eq(products.id, edited))
    await db.update(stock).set({ quantity: 4000, updatedAt: clock.now }).where(eq(stock.productId, sold))

    const changes = await getPosCatalog(deps, staff, { since: syncedAt })

    const ids = changes.items.map((item) => item.id)
    expect(ids).toEqual(expect.arrayContaining([edited, sold]))
    expect(ids).not.toContain(untouched)
    expect(changes.items.find((item) => item.id === sold)?.stock).toBe(4000)
    expect(changes.syncedAt).toBeGreaterThan(syncedAt)
  })

  it('mốc đồng bộ lùi lại một chút để không sót thay đổi đang ghi dở', async () => {
    const { syncedAt } = await getPosCatalog(deps, staff, {})
    const id = await createProduct({ updatedAt: clock.now - 1000 })

    expect(await find(id, syncedAt)).toBeDefined()
  })

  it('R10: bản cập nhật báo hàng vừa ngừng bán để trình duyệt bỏ đi', async () => {
    const id = await createProduct({ isActive: false, updatedAt: clock.now })

    expect(await find(id, clock.now)).toMatchObject({ isActive: false })
  })

  it('R12: chưa chọn cửa hàng thì bị từ chối', async () => {
    await expect(getPosCatalog(deps, { ...staff, currentStoreId: null }, {})).rejects.toMatchObject({
      code: ErrorCode.Forbidden,
    })
  })

  it('cửa hàng chưa có kho bán hàng thì báo lỗi', async () => {
    const bare = await createStore({ code: `B${newUuid().slice(-8)}` })

    await expect(getPosCatalog(deps, { ...staff, currentStoreId: bare }, {})).rejects.toMatchObject({
      code: ErrorCode.WarehouseNotEligible,
    })
  })
})
