import { API_TOKEN_PREFIX, type CreateApiTokenInput, ErrorCode } from '@kimhuyhoang/shared'
import { and, eq } from 'drizzle-orm'
import { describe, expect, it } from 'vitest'
import { createStore, db } from '../../../test/factories/catalog'
import { signIn, testDeps } from '../../../test/factories/users'
import { apiTokens } from '../../db/schema/api-tokens'
import { auditLogs } from '../../db/schema/documents'
import { stores } from '../../db/schema/stores'
import { users } from '../../db/schema/users'
import { createApiToken, listApiTokens, resolveApiToken, revokeApiToken } from '.'

const DAY_MS = 86_400_000

const failsWith = (code: ErrorCode) => expect.objectContaining({ code }) as Error

async function setup(input: Partial<CreateApiTokenInput> = {}) {
  const { deps, clock } = testDeps()
  const { actor, user } = await signIn(deps, { role: 'ADMIN' })
  const storeId = await createStore()
  const values: CreateApiTokenInput = {
    name: 'Bot thử',
    storeId,
    scopes: ['stock:read'],
    expiresInDays: null,
    ...input,
  }
  const created = await createApiToken(deps, actor, values)
  return { deps, clock, actor, user, storeId: values.storeId, ...created }
}

const rowOf = (id: string) => db.select().from(apiTokens).where(eq(apiTokens.id, id)).get()

const auditOf = (entityId: string, action: string) =>
  db
    .select()
    .from(auditLogs)
    .where(and(eq(auditLogs.entityId, entityId), eq(auditLogs.action, action)))

describe('tạo API token', () => {
  it('R14: DB chỉ lưu hash, không lưu token gốc', async () => {
    const { id, token } = await setup()

    const row = await rowOf(id)

    expect(token.startsWith(API_TOKEN_PREFIX)).toBe(true)
    expect(row?.tokenHash).toMatch(/^[0-9a-f]{64}$/)
    expect(JSON.stringify(row)).not.toContain(token.slice(API_TOKEN_PREFIX.length))
  })

  it('R14: ghi audit, không ghi token vào audit', async () => {
    const { id, token } = await setup()

    const entries = await auditOf(id, 'api-token.create')

    expect(entries).toHaveLength(1)
    expect(JSON.stringify(entries)).not.toContain(token)
  })

  it('cửa hàng không tồn tại → NOT_FOUND', async () => {
    await expect(setup({ storeId: 'khong-co' })).rejects.toThrow(failsWith(ErrorCode.NotFound))
  })

  it('cửa hàng đã ngừng → NOT_FOUND', async () => {
    const storeId = await createStore({ isActive: false })

    await expect(setup({ storeId })).rejects.toThrow(failsWith(ErrorCode.NotFound))
  })

  it('R12: nhân viên không tạo, xem hay thu hồi được token', async () => {
    const { deps, id, storeId } = await setup()
    const { actor } = await signIn(deps)
    const forbidden = failsWith(ErrorCode.Forbidden)
    const input: CreateApiTokenInput = { name: 'x', storeId, scopes: ['stock:read'], expiresInDays: null }

    await expect(createApiToken(deps, actor, input)).rejects.toThrow(forbidden)
    await expect(listApiTokens(deps, actor, { limit: 10 })).rejects.toThrow(forbidden)
    await expect(revokeApiToken(deps, actor, id)).rejects.toThrow(forbidden)
  })
})

describe('xác thực API token', () => {
  it('R14, R12: token đóng vai nhân viên của đúng cửa hàng nó gắn vào', async () => {
    const { deps, id, token, storeId, user } = await setup({ scopes: ['stock:read', 'debt:write'] })

    const resolved = await resolveApiToken(deps, token)

    expect(resolved).toEqual({
      scopes: ['stock:read', 'debt:write'],
      actor: expect.objectContaining({
        userId: user.id,
        role: 'USER',
        currentStoreId: storeId,
        apiTokenId: id,
      }) as unknown,
    })
  })

  it('token lạ → null', async () => {
    const { deps } = testDeps()

    expect(await resolveApiToken(deps, `${API_TOKEN_PREFIX}${'0'.repeat(64)}`)).toBeNull()
  })

  it('R14: token bị thu hồi bị từ chối ngay', async () => {
    const { deps, actor, id, token } = await setup()

    await revokeApiToken(deps, actor, id)

    expect(await resolveApiToken(deps, token)).toBeNull()
    expect(await auditOf(id, 'api-token.revoke')).toHaveLength(1)
  })

  it('R14: token hết hạn bị từ chối', async () => {
    const { deps, clock, token } = await setup({ expiresInDays: 30 })

    clock.now += 30 * DAY_MS - 1
    expect(await resolveApiToken(deps, token)).not.toBeNull()
    clock.now += 1
    expect(await resolveApiToken(deps, token)).toBeNull()
  })

  it.each([
    ['bị khoá', { isActive: false }],
    ['không còn là Admin', { role: 'USER' as const }],
  ])('R14: người tạo %s → token ngừng hoạt động', async (_label, change) => {
    const { deps, user, token } = await setup()

    await db.update(users).set(change).where(eq(users.id, user.id))

    expect(await resolveApiToken(deps, token)).toBeNull()
  })

  it('R12: cửa hàng ngừng hoạt động → token ngừng hoạt động', async () => {
    const { deps, storeId, token } = await setup()

    await db.update(stores).set({ isActive: false }).where(eq(stores.id, storeId))

    expect(await resolveApiToken(deps, token)).toBeNull()
  })

  it('ghi lần dùng cuối, nhiều nhất một lần mỗi phút', async () => {
    const { deps, clock, id, token } = await setup()
    const first = clock.now

    await resolveApiToken(deps, token)
    clock.now = first + 59_999
    await resolveApiToken(deps, token)
    expect((await rowOf(id))?.lastUsedAt).toBe(first)

    clock.now = first + 60_000
    await resolveApiToken(deps, token)
    expect((await rowOf(id))?.lastUsedAt).toBe(first + 60_000)
  })
})

describe('xem và thu hồi', () => {
  it('danh sách không chứa token hay hash', async () => {
    const { deps, actor, id, token } = await setup()
    const hash = (await rowOf(id))?.tokenHash ?? ''

    const page = await listApiTokens(deps, actor, { limit: 200 })

    expect(JSON.stringify(page)).not.toContain(token)
    expect(JSON.stringify(page)).not.toContain(hash)
    expect(page.items.find((item) => item.id === id)).toMatchObject({
      name: 'Bot thử',
      storeName: 'Cửa hàng thử',
      createdByName: 'Người thử',
      status: 'ACTIVE',
      lastUsedAt: null,
      expiresAt: null,
    })
  })

  it('trạng thái: hết hạn, đã thu hồi, bị vô hiệu', async () => {
    const expiring = await setup({ expiresInDays: 1 })
    const revoked = await setup()
    const disabled = await setup()
    await revokeApiToken(revoked.deps, revoked.actor, revoked.id)
    await db.update(users).set({ isActive: false }).where(eq(users.id, disabled.user.id))
    expiring.clock.now += DAY_MS

    const { items } = await listApiTokens(expiring.deps, expiring.actor, { limit: 200 })
    const statusOf = (id: string) => items.find((item) => item.id === id)?.status

    expect([statusOf(expiring.id), statusOf(revoked.id), statusOf(disabled.id)]).toEqual([
      'EXPIRED',
      'REVOKED',
      'DISABLED',
    ])
  })

  it('phân trang cursor, mới nhất trước', async () => {
    const older = await setup()
    older.clock.now += 1000
    const newer = await createApiToken(older.deps, older.actor, {
      name: 'Mới hơn',
      storeId: older.storeId,
      scopes: ['stock:read'],
      expiresInDays: null,
    })

    const first = await listApiTokens(older.deps, older.actor, { limit: 1 })
    const second = await listApiTokens(older.deps, older.actor, {
      limit: 200,
      cursor: first.nextCursor ?? '',
    })

    expect(first.items.map((item) => item.id)).toEqual([newer.id])
    expect(second.items.map((item) => item.id)).toContain(older.id)
    expect(second.items.map((item) => item.id)).not.toContain(newer.id)
  })

  it('thu hồi token đã thu hồi hoặc không tồn tại → NOT_FOUND, không ghi thêm audit', async () => {
    const { deps, actor, id } = await setup()
    await revokeApiToken(deps, actor, id)
    const notFound = failsWith(ErrorCode.NotFound)

    await expect(revokeApiToken(deps, actor, id)).rejects.toThrow(notFound)
    await expect(revokeApiToken(deps, actor, 'khong-co')).rejects.toThrow(notFound)
    expect(await auditOf(id, 'api-token.revoke')).toHaveLength(1)
  })
})
