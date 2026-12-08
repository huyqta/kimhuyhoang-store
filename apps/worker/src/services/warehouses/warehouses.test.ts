import { ErrorCode } from '@kimhuyhoang/shared'
import { eq } from 'drizzle-orm'
import { describe, expect, it } from 'vitest'
import { changeStock, createProduct, createStore, createWarehouse, db } from '../../../test/factories/catalog'
import { signIn, testDeps } from '../../../test/factories/users'
import { auditLogs } from '../../db/schema/documents'
import { warehouses } from '../../db/schema/stores'
import {
  activateWarehouse,
  createWarehouse as addWarehouse,
  deactivateWarehouse,
  listWarehouses,
  setDefaultWarehouse,
  updateWarehouse,
} from '.'

const input = { name: 'Kho phụ', address: '', allowNegativeStock: false }

async function admin() {
  const { deps } = testDeps()
  const { actor } = await signIn(deps, { role: 'ADMIN' })
  return { deps, actor }
}

/** Cửa hàng có sẵn kho mặc định và một kho thường. */
async function storeWithTwo() {
  const storeId = await createStore()
  const main = await createWarehouse({ storeId, isDefaultForStore: true })
  const spare = await createWarehouse({ storeId })
  return { ...(await admin()), storeId, main, spare }
}

const rowOf = (id: string) => db.select().from(warehouses).where(eq(warehouses.id, id)).get()
const auditsOf = async (entityId: string) =>
  (await db.select().from(auditLogs).where(eq(auditLogs.entityId, entityId))).map((row) => row.action)

describe('quản lý kho', () => {
  it('thêm kho cho cửa hàng và kho tổng; kho thêm sau không là mặc định', async () => {
    const { deps, actor } = await admin()
    const storeId = await createStore()

    const own = await addWarehouse(deps, actor, { ...input, storeId })
    const shared = await addWarehouse(deps, actor, { ...input, storeId: null, allowNegativeStock: true })

    expect(own).toMatchObject({ storeId, isDefaultForStore: false, isActive: true, address: '' })
    expect(shared).toMatchObject({ storeId: null, allowNegativeStock: true, isDefaultForStore: false })
    expect(await auditsOf(own.id)).toEqual(['warehouse.create'])
  })

  it('không thêm được kho vào cửa hàng không tồn tại hoặc đã ngừng', async () => {
    const { deps, actor } = await admin()
    const closed = await createStore({ isActive: false })
    const before = (await db.select().from(warehouses)).length

    for (const storeId of ['khong-co', closed]) {
      await expect(addWarehouse(deps, actor, { ...input, storeId })).rejects.toMatchObject({
        code: ErrorCode.NotFound,
      })
    }

    expect((await db.select().from(warehouses)).length).toBe(before)
  })

  it('R3: bật cho phép tồn âm thì bán quá tồn được, tắt thì bị chặn lại', async () => {
    const { deps, actor, spare } = await storeWithTwo()
    const productId = await createProduct()

    await updateWarehouse(deps, actor, spare, { allowNegativeStock: true })
    await changeStock(productId, spare, -1000).run()
    await updateWarehouse(deps, actor, spare, { allowNegativeStock: false })

    await expect(changeStock(productId, spare, -1000).run()).rejects.toThrow('INSUFFICIENT_STOCK')
    expect(await auditsOf(spare)).toEqual(['warehouse.update', 'warehouse.update'])
  })

  it('đổi kho mặc định: luôn đúng một kho mặc định', async () => {
    const { deps, actor, main, spare } = await storeWithTwo()

    await setDefaultWarehouse(deps, actor, spare)

    expect(await rowOf(spare)).toMatchObject({ isDefaultForStore: true })
    expect(await rowOf(main)).toMatchObject({ isDefaultForStore: false })

    await setDefaultWarehouse(deps, actor, spare)
    expect(await rowOf(spare)).toMatchObject({ isDefaultForStore: true })
  })

  it('kho đã ngừng và kho tổng không đặt làm mặc định được; mặc định cũ giữ nguyên', async () => {
    const { deps, actor, storeId, main } = await storeWithTwo()
    const closed = await createWarehouse({ storeId, isActive: false })
    const shared = await createWarehouse()

    for (const id of [closed, shared]) {
      await expect(setDefaultWarehouse(deps, actor, id)).rejects.toMatchObject({
        code: ErrorCode.WarehouseNotEligible,
      })
    }

    expect(await rowOf(main)).toMatchObject({ isDefaultForStore: true })
    expect(await auditsOf(closed)).toEqual([])
  })

  it('không ngừng được kho mặc định', async () => {
    const { deps, actor, main } = await storeWithTwo()

    await expect(deactivateWarehouse(deps, actor, main)).rejects.toMatchObject({
      code: ErrorCode.DefaultWarehouseRequired,
    })

    expect(await rowOf(main)).toMatchObject({ isActive: true })
  })

  it.each([
    ['còn hàng', 1000],
    ['đang âm', -1000],
  ])('R4: không ngừng được kho %s', async (_label, quantity) => {
    const { deps, actor } = await admin()
    const id = await createWarehouse({ allowNegativeStock: true })
    await changeStock(await createProduct(), id, quantity).run()

    await expect(deactivateWarehouse(deps, actor, id)).rejects.toMatchObject({
      code: ErrorCode.WarehouseHasStock,
    })

    expect(await rowOf(id)).toMatchObject({ isActive: true })
    expect(await auditsOf(id)).toEqual([])
  })

  it('ngừng rồi mở lại kho thường', async () => {
    const { deps, actor, spare } = await storeWithTwo()

    await deactivateWarehouse(deps, actor, spare)
    expect(await rowOf(spare)).toMatchObject({ isActive: false })

    await activateWarehouse(deps, actor, spare)
    expect(await rowOf(spare)).toMatchObject({ isActive: true })
    expect(await auditsOf(spare)).toEqual(['warehouse.deactivate', 'warehouse.activate'])
  })

  it('kho không tồn tại: NOT_FOUND, không ghi gì', async () => {
    const { deps, actor } = await admin()
    const actions = [
      () => updateWarehouse(deps, actor, 'khong-co', { name: 'x' }),
      () => setDefaultWarehouse(deps, actor, 'khong-co'),
      () => deactivateWarehouse(deps, actor, 'khong-co'),
      () => activateWarehouse(deps, actor, 'khong-co'),
    ]

    for (const act of actions) await expect(act()).rejects.toMatchObject({ code: ErrorCode.NotFound })

    expect(await auditsOf('khong-co')).toEqual([])
  })

  it('liệt kê kho, phân trang bằng cursor', async () => {
    const { deps } = await admin()
    await createWarehouse()
    await createWarehouse({ isActive: false })

    const first = await listWarehouses(deps, { limit: 1 })
    const second = await listWarehouses(deps, { limit: 1, cursor: first.nextCursor ?? '' })

    expect(second.items[0]?.id).not.toBe(first.items[0]?.id)
  })
})
