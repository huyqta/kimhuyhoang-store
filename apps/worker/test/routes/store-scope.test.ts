import { StoreChoices } from '@kimhuyhoang/shared'
import { describe, expect, it } from 'vitest'
import { createStore } from '../factories/catalog'
import { call, cookieFor } from '../factories/http'
import { assignStores, createUser } from '../factories/users'

async function staffOf(storeId: string) {
  const user = await createUser()
  await assignStores(user.id, storeId)
  return cookieFor(user.username)
}

const choicesOf = async (cookie: string) =>
  StoreChoices.parse(await (await call('GET', '/auth/stores', { cookie })).json())

const select = (cookie: string, body: unknown) => call('POST', '/auth/current-store', { cookie, body })

describe('phân quyền theo cửa hàng', () => {
  it('R12: User cửa hàng A không đọc và không chọn được cửa hàng B', async () => {
    const storeA = await createStore()
    const storeB = await createStore()
    const cookie = await staffOf(storeA)

    const response = await select(cookie, { storeId: storeB })

    expect(response.status).toBe(404)
    expect(await response.json()).toMatchObject({ error: { code: 'NOT_FOUND' } })
    const choices = await choicesOf(cookie)
    expect(choices.items.map((s) => s.id)).toEqual([storeA])
    expect(choices.currentStoreId).toBe(storeA)
  })

  it('chọn cửa hàng được gán: 204, request sau dùng cửa hàng đó', async () => {
    const user = await createUser()
    const [first, second] = [await createStore(), await createStore()]
    await assignStores(user.id, first, second)
    const cookie = await cookieFor(user.username)

    expect((await select(cookie, { storeId: second })).status).toBe(204)

    expect((await choicesOf(cookie)).currentStoreId).toBe(second)
  })

  it('R12: store_id gửi kèm trong query không đổi được phạm vi dữ liệu', async () => {
    const storeA = await createStore()
    const storeB = await createStore()
    const cookie = await staffOf(storeA)

    const response = await call('GET', `/auth/stores?storeId=${storeB}`, { cookie })

    const choices = StoreChoices.parse(await response.json())
    expect(choices.items.map((s) => s.id)).toEqual([storeA])
    expect(choices.currentStoreId).toBe(storeA)
  })

  it('thiếu storeId: 400', async () => {
    const cookie = await staffOf(await createStore())

    expect((await select(cookie, {})).status).toBe(400)
  })
})
