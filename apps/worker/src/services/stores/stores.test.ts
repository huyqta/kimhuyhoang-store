import { ErrorCode } from '@kimhuyhoang/shared'
import { eq } from 'drizzle-orm'
import { describe, expect, it } from 'vitest'
import { createStore, db } from '../../../test/factories/catalog'
import { actorOf, assignStores, PASSWORD, sessionsOf, signIn, testDeps } from '../../../test/factories/users'
import { stores } from '../../db/schema/stores'
import { userStores } from '../../db/schema/users'
import { login } from '../auth'
import { listStoreChoices, selectStore } from '.'

const notFound = { code: ErrorCode.NotFound }

/** Nhân viên được gán `count` cửa hàng mới, đã đăng nhập. */
async function staffWithStores(count: number) {
  const { deps } = testDeps()
  const staff = await signIn(deps)
  const storeIds = await Promise.all(Array.from({ length: count }, () => createStore()))
  if (storeIds.length > 0) await assignStores(staff.user.id, ...storeIds)
  const actor = () => actorOf(deps, staff.token)
  return { deps, staff, storeIds, actor }
}

const idsOf = (choices: { items: { id: string }[] }) => choices.items.map((s) => s.id).sort()

describe('cửa hàng đang làm việc', () => {
  it('R12: User chỉ thấy cửa hàng được gán và còn hoạt động', async () => {
    const { deps, storeIds, actor } = await staffWithStores(2)
    const closed = await createStore({ isActive: false })
    const other = await createStore()
    await assignStores((await actor()).userId, closed)

    const choices = await listStoreChoices(deps, await actor())

    expect(idsOf(choices)).toEqual([...storeIds].sort())
    expect(idsOf(choices)).not.toContain(other)
  })

  it('R12: Admin thấy mọi cửa hàng và chọn được dù không được gán', async () => {
    const { deps } = testDeps()
    const admin = await signIn(deps, { role: 'ADMIN' })
    const [first, second] = [await createStore(), await createStore()]

    await selectStore(deps, await actorOf(deps, admin.token), second)

    const choices = await listStoreChoices(deps, await actorOf(deps, admin.token))
    expect(idsOf(choices)).toEqual(expect.arrayContaining([first, second]))
    expect(choices.currentStoreId).toBe(second)
  })

  it('chỉ được gán một cửa hàng: chọn sẵn, không cần thao tác', async () => {
    const { storeIds, actor } = await staffWithStores(1)

    expect((await actor()).currentStoreId).toBe(storeIds[0])
  })

  it('được gán nhiều cửa hàng: chưa chọn cho tới khi người dùng chọn, chọn lại được', async () => {
    const { deps, storeIds, actor } = await staffWithStores(2)
    const [first = '', second = ''] = storeIds
    expect((await actor()).currentStoreId).toBeNull()

    await selectStore(deps, await actor(), second)
    expect((await actor()).currentStoreId).toBe(second)

    await selectStore(deps, await actor(), first)
    expect((await actor()).currentStoreId).toBe(first)
  })

  it('chưa được gán cửa hàng nào: không có cửa hàng', async () => {
    const { deps, actor } = await staffWithStores(0)

    expect(await listStoreChoices(deps, await actor())).toEqual({ items: [], currentStoreId: null })
  })

  it('R12: User không chọn được cửa hàng không được gán, đã ngừng hoặc không tồn tại', async () => {
    const { deps, staff, storeIds, actor } = await staffWithStores(2)
    const other = await createStore()
    const closed = await createStore({ isActive: false })
    await assignStores(staff.user.id, closed)

    for (const storeId of [other, closed, 'khong-co']) {
      await expect(selectStore(deps, await actor(), storeId)).rejects.toMatchObject(notFound)
    }

    expect(await sessionsOf(staff.user.id)).toMatchObject([{ currentStoreId: null }])
    expect(idsOf(await listStoreChoices(deps, await actor()))).toEqual([...storeIds].sort())
  })

  it('R4: bị bỏ gán sau khi request đã qua kiểm tra phiên thì không chọn được', async () => {
    const { deps, staff, storeIds, actor } = await staffWithStores(2)
    const [first = ''] = storeIds
    const stale = await actor()
    await db.delete(userStores).where(eq(userStores.storeId, first))

    await expect(selectStore(deps, stale, first)).rejects.toMatchObject(notFound)
    expect(await sessionsOf(staff.user.id)).toMatchObject([{ currentStoreId: null }])
  })

  it.each([
    ['bị bỏ gán', (storeId: string) => db.delete(userStores).where(eq(userStores.storeId, storeId))],
    [
      'ngừng hoạt động',
      (storeId: string) => db.update(stores).set({ isActive: false }).where(eq(stores.id, storeId)),
    ],
  ])('R12: cửa hàng đang chọn %s thì phải chọn lại, không tự chuyển sang cái còn lại', async (_, revoke) => {
    const { deps, storeIds, actor } = await staffWithStores(2)
    const [first = ''] = storeIds
    await selectStore(deps, await actor(), first)

    await revoke(first)

    expect((await actor()).currentStoreId).toBeNull()
  })

  it('đang được chọn sẵn mà được gán thêm cửa hàng thì phải tự chọn', async () => {
    const { staff, actor } = await staffWithStores(1)

    await assignStores(staff.user.id, await createStore())

    expect((await actor()).currentStoreId).toBeNull()
  })

  it('R12: lựa chọn gắn với từng phiên, không đổi phiên khác của cùng người dùng', async () => {
    const { deps, staff, storeIds, actor } = await staffWithStores(2)
    const [first = ''] = storeIds
    const input = { username: staff.user.username, password: PASSWORD }
    const second = await login(deps, input, { ip: '1.1.1.1' })

    await selectStore(deps, await actor(), first)

    expect((await actorOf(deps, second.token)).currentStoreId).toBeNull()
    const saved = (await sessionsOf(staff.user.id)).map((s) => s.currentStoreId)
    expect(saved.sort()).toEqual([first, null].sort())
  })
})
