import { ErrorCode } from '@kimhuyhoang/shared'
import { eq } from 'drizzle-orm'
import { describe, expect, it } from 'vitest'
import { changeStock, createProduct, createStore, createWarehouse, db } from '../../../test/factories/catalog'
import { actorOf, signIn, testDeps } from '../../../test/factories/users'
import { auditLogs } from '../../db/schema/documents'
import { stores, warehouses } from '../../db/schema/stores'
import type { Actor, ServiceDeps } from '../deps'
import { activateStore, createStore as addStore, deactivateStore, listStores, updateStore } from '.'

const input = (code: string) => ({
  code,
  name: 'Chợ Lớn',
  address: '12 Hải Thượng Lãn Ông',
  phone: '',
  receiptFooter: 'Cảm ơn quý khách',
  warehouseName: 'Kho Chợ Lớn',
})

async function admin() {
  const { deps } = testDeps()
  const session = await signIn(deps, { role: 'ADMIN' })
  const actor = () => actorOf(deps, session.token)
  return { deps, actor }
}

const warehousesOf = (storeId: string) => db.select().from(warehouses).where(eq(warehouses.storeId, storeId))
const auditsOf = async (entityId: string) =>
  (await db.select().from(auditLogs).where(eq(auditLogs.entityId, entityId))).map((row) => row.action)
const isActive = async (id: string) =>
  (await db.select().from(stores).where(eq(stores.id, id)).get())?.isActive

describe('quản lý cửa hàng', () => {
  it('R2: tạo cửa hàng kèm đúng một kho mặc định trong cùng một lần ghi', async () => {
    const { deps, actor } = await admin()

    const store = await addStore(deps, await actor(), input('MOI1'))

    expect(store).toMatchObject({ code: 'MOI1', phone: '', isActive: true })
    expect(await warehousesOf(store.id)).toMatchObject([
      { name: 'Kho Chợ Lớn', isDefaultForStore: true, allowNegativeStock: false, isActive: true },
    ])
    expect(await auditsOf(store.id)).toEqual(['store.create'])
  })

  it('R2: trùng mã thì không tạo cả cửa hàng lẫn kho', async () => {
    const { deps, actor } = await admin()
    await addStore(deps, await actor(), input('TRUNG'))
    const before = (await db.select().from(warehouses)).length

    await expect(addStore(deps, await actor(), input('TRUNG'))).rejects.toMatchObject({
      code: ErrorCode.DuplicateStoreCode,
    })

    expect((await db.select().from(warehouses)).length).toBe(before)
  })

  it.each([
    ['tạo thêm', (deps: ServiceDeps, actor: Actor) => addStore(deps, actor, input('THEM'))],
    [
      'mở lại cửa hàng khác',
      async (deps: ServiceDeps, actor: Actor) =>
        activateStore(deps, actor, await createStore({ isActive: false })),
    ],
  ])('Admin đang được chọn sẵn cửa hàng duy nhất thì vẫn ở đó sau khi %s', async (_label, act) => {
    await db.update(stores).set({ isActive: false })
    const first = await createStore()
    const { deps, actor } = await admin()
    expect((await actor()).currentStoreId).toBe(first)

    await act(deps, await actor())

    expect((await actor()).currentStoreId).toBe(first)
  })

  it('sửa chỉ đổi trường được gửi; chuỗi rỗng xoá thông tin', async () => {
    const { deps, actor } = await admin()
    const store = await addStore(deps, await actor(), input('SUA1'))

    const updated = await updateStore(deps, await actor(), store.id, { name: 'Tên mới', receiptFooter: '' })

    expect(updated).toEqual({ ...store, name: 'Tên mới', receiptFooter: '' })
    expect(await auditsOf(store.id)).toEqual(['store.create', 'store.update'])
  })

  it('ngừng rồi mở lại; kho của cửa hàng giữ nguyên', async () => {
    const { deps, actor } = await admin()
    const store = await addStore(deps, await actor(), input('NGUNG'))

    await deactivateStore(deps, await actor(), store.id)
    expect(await isActive(store.id)).toBe(false)
    expect(await warehousesOf(store.id)).toMatchObject([{ isActive: true, isDefaultForStore: true }])

    await activateStore(deps, await actor(), store.id)
    expect(await isActive(store.id)).toBe(true)
    expect(await auditsOf(store.id)).toEqual(['store.create', 'store.deactivate', 'store.activate'])
  })

  it.each([
    ['còn hàng', 1000],
    ['đang âm', -1000],
  ])('R4: không ngừng được cửa hàng có kho %s', async (_label, quantity) => {
    const { deps, actor } = await admin()
    const storeId = await createStore()
    const warehouseId = await createWarehouse({ storeId, allowNegativeStock: true })
    await changeStock(await createProduct(), warehouseId, quantity).run()

    await expect(deactivateStore(deps, await actor(), storeId)).rejects.toMatchObject({
      code: ErrorCode.WarehouseHasStock,
    })

    expect(await isActive(storeId)).toBe(true)
    expect(await auditsOf(storeId)).toEqual([])
  })

  it('tồn đã về 0 thì ngừng được', async () => {
    const { deps, actor } = await admin()
    const storeId = await createStore()
    const warehouseId = await createWarehouse({ storeId })
    const productId = await createProduct()
    await changeStock(productId, warehouseId, 1000).run()
    await changeStock(productId, warehouseId, -1000).run()

    await deactivateStore(deps, await actor(), storeId)

    expect(await isActive(storeId)).toBe(false)
  })

  it('cửa hàng không tồn tại: NOT_FOUND, không ghi gì', async () => {
    const { deps, actor } = await admin()
    const missing = { code: ErrorCode.NotFound }

    await expect(updateStore(deps, await actor(), 'khong-co', { name: 'x' })).rejects.toMatchObject(missing)
    await expect(deactivateStore(deps, await actor(), 'khong-co')).rejects.toMatchObject(missing)
    await expect(activateStore(deps, await actor(), 'khong-co')).rejects.toMatchObject(missing)

    expect(await auditsOf('khong-co')).toEqual([])
  })

  it('liệt kê cả cửa hàng đã ngừng, phân trang bằng cursor', async () => {
    const { deps } = await admin()
    const ids = [await createStore(), await createStore({ isActive: false })]

    const seen: string[] = []
    let cursor: string | null = null
    do {
      const page = await listStores(deps, { limit: 1, ...(cursor && { cursor }) })
      seen.push(...page.items.map((store) => store.id))
      cursor = page.nextCursor
    } while (cursor)

    expect(seen).toEqual(expect.arrayContaining(ids))
    expect(new Set(seen).size).toBe(seen.length)
  })
})
