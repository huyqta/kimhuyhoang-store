import { type CreateUserInput, ErrorCode } from '@kimhuyhoang/shared'
import { eq } from 'drizzle-orm'
import { describe, expect, it } from 'vitest'
import { createStore, db } from '../../../test/factories/catalog'
import { actorOf, assignStores, PASSWORD, sessionsOf, signIn, testDeps } from '../../../test/factories/users'
import { auditLogs } from '../../db/schema/documents'
import { userStores, users } from '../../db/schema/users'
import { login, resolveSession } from '../auth'
import { listStoreChoices } from '../stores'
import { activateUser, createUser, deactivateUser, listUsers, resetPassword, updateUser } from '.'

const userRow = (id: string) => db.select().from(users).where(eq(users.id, id)).get()
const logsOf = (id: string) => db.select().from(auditLogs).where(eq(auditLogs.entityId, id))
const storesOf = async (userId: string) =>
  (await db.select().from(userStores).where(eq(userStores.userId, userId))).map((row) => row.storeId).sort()

let sequence = 0
const input = (values: Partial<CreateUserInput> = {}): CreateUserInput => ({
  username: `nv${String(++sequence)}`,
  password: 'mat-khau-moi',
  fullName: 'Nhân viên mới',
  role: 'USER',
  storeIds: [],
  ...values,
})

async function setup() {
  const { deps, clock } = testDeps()
  const admin = await signIn(deps, { role: 'ADMIN' })
  return { deps, clock, admin }
}

const signInAs = (deps: Parameters<typeof login>[0], username: string, password: string) =>
  login(deps, { username, password }, { ip: '2.2.2.2' })

/** Một dòng audit chiếm sẵn id, để câu ghi audit của thao tác sau bị lỗi. */
async function failingAudit(deps: Parameters<typeof login>[0], actorId: string, id: string) {
  await db
    .insert(auditLogs)
    .values({ id, actorId, action: 'thu', entity: 'thu', entityId: 'thu', createdAt: 0 })
  let first = true
  return {
    ...deps,
    // `createUser` xin id cho tài khoản trước, id sau mới là của audit.
    newId: () => {
      const value = first ? deps.newId() : id
      first = false
      return value
    },
  }
}

describe('tạo tài khoản', () => {
  it('R12: nhân viên mới đăng nhập được và chỉ thấy cửa hàng được gán', async () => {
    const { deps, admin } = await setup()
    const assigned = await createStore()
    await createStore()

    const created = await createUser(deps, admin.actor, input({ storeIds: [assigned] }))

    const { token } = await signInAs(deps, created.username, 'mat-khau-moi')
    const choices = await listStoreChoices(deps, await actorOf(deps, token))
    expect(choices.items.map((store) => store.id)).toEqual([assigned])
    expect(choices.currentStoreId).toBe(assigned)
    expect(created).toEqual({
      id: created.id,
      username: created.username,
      fullName: 'Nhân viên mới',
      role: 'USER',
      isActive: true,
      storeIds: [assigned],
    })
    expect(await logsOf(created.id)).toMatchObject([{ action: 'user.create' }])
    expect((await userRow(created.id))?.passwordHash).toMatch(/^pbkdf2\$/)
  })

  it('Admin không được gán cửa hàng', async () => {
    const { deps, admin } = await setup()
    const storeId = await createStore()

    const created = await createUser(deps, admin.actor, input({ role: 'ADMIN', storeIds: [storeId] }))

    expect(created.storeIds).toEqual([])
    expect(await storesOf(created.id)).toEqual([])
  })

  it('R4: trùng tên đăng nhập thì báo lỗi, không ghi gì thêm', async () => {
    const { deps, admin } = await setup()
    const storeId = await createStore()
    const first = await createUser(deps, admin.actor, input())

    const again = createUser(deps, admin.actor, input({ username: first.username, storeIds: [storeId] }))

    await expect(again).rejects.toMatchObject({ code: ErrorCode.DuplicateUsername })
    expect(await db.select().from(userStores).where(eq(userStores.storeId, storeId))).toEqual([])
  })

  it.each([
    ['không tồn tại', () => Promise.resolve('khong-co')],
    ['đã ngừng', () => createStore({ isActive: false })],
  ])('cửa hàng %s: 404 và không tạo tài khoản', async (_label, storeOf) => {
    const { deps, admin } = await setup()
    const values = input({ storeIds: [await createStore(), await storeOf()] })

    await expect(createUser(deps, admin.actor, values)).rejects.toMatchObject({ code: ErrorCode.NotFound })
    expect(await db.select().from(users).where(eq(users.username, values.username))).toEqual([])
  })

  it('R4: Admin vừa bị hạ quyền thì không tạo được tài khoản', async () => {
    const { deps, admin } = await setup()
    await db.update(users).set({ role: 'USER' }).where(eq(users.id, admin.user.id))
    const values = input()

    await expect(createUser(deps, admin.actor, values)).rejects.toMatchObject({ code: ErrorCode.Forbidden })
    expect(await db.select().from(users).where(eq(users.username, values.username))).toEqual([])
  })

  it('R2: ghi audit lỗi thì không tạo tài khoản, không gán cửa hàng', async () => {
    const { deps, admin } = await setup()
    const storeId = await createStore()
    const values = input({ storeIds: [storeId] })
    const broken = await failingAudit(deps, admin.user.id, 'audit-trung-1')

    await expect(createUser(broken, admin.actor, values)).rejects.toThrow()

    expect(await db.select().from(users).where(eq(users.username, values.username))).toEqual([])
    expect(await db.select().from(userStores).where(eq(userStores.storeId, storeId))).toEqual([])
  })
})

describe('sửa tài khoản', () => {
  it('R12: đổi cửa hàng được gán có hiệu lực ngay với phiên đang mở', async () => {
    const { deps, admin } = await setup()
    const [before, after] = [await createStore(), await createStore()]
    const staff = await signIn(deps)
    await assignStores(staff.user.id, before)

    const updated = await updateUser(deps, admin.actor, staff.user.id, { storeIds: [after] })

    expect(updated).toMatchObject({ fullName: staff.user.fullName, storeIds: [after] })
    expect((await actorOf(deps, staff.token)).currentStoreId).toBe(after)
    expect(await logsOf(staff.user.id)).toMatchObject([{ action: 'user.update' }])
  })

  it('đổi họ tên thì giữ nguyên cửa hàng', async () => {
    const { deps, admin } = await setup()
    const storeId = await createStore()
    const staff = await signIn(deps)
    await assignStores(staff.user.id, storeId)

    const updated = await updateUser(deps, admin.actor, staff.user.id, { fullName: 'Tên khác' })

    expect(updated).toMatchObject({ fullName: 'Tên khác', role: 'USER', storeIds: [storeId] })
  })

  it('gán lại cửa hàng không làm mất phần gán ở cửa hàng đang ngừng', async () => {
    const { deps, admin } = await setup()
    const closed = await createStore({ isActive: false })
    const open = await createStore()
    const staff = await signIn(deps)
    await assignStores(staff.user.id, closed, open)

    const updated = await updateUser(deps, admin.actor, staff.user.id, { storeIds: [] })

    expect(updated.storeIds).toEqual([])
    expect(await storesOf(staff.user.id)).toEqual([closed])
  })

  it('nâng thành Admin thì bỏ hết phần gán, kể cả khi gửi kèm cửa hàng', async () => {
    const { deps, admin } = await setup()
    const storeId = await createStore()
    const staff = await signIn(deps)
    await assignStores(staff.user.id, storeId, await createStore({ isActive: false }))

    await updateUser(deps, admin.actor, staff.user.id, { role: 'ADMIN', storeIds: [storeId] })

    expect(await storesOf(staff.user.id)).toEqual([])
    expect((await actorOf(deps, staff.token)).role).toBe('ADMIN')
  })

  it('nâng thành Admin thì không xét cửa hàng gửi kèm, audit không ghi là đã gán', async () => {
    const { deps, admin } = await setup()
    const staff = await signIn(deps)
    const closed = await createStore({ isActive: false })

    await updateUser(deps, admin.actor, staff.user.id, { role: 'ADMIN', storeIds: [closed] })

    expect(await userRow(staff.user.id)).toMatchObject({ role: 'ADMIN' })
    const [log] = await logsOf(staff.user.id)
    expect(JSON.parse(log?.payload ?? '')).toEqual({ role: 'ADMIN', storeIds: [] })
  })

  it('R2: ghi audit lỗi thì giữ nguyên hồ sơ và phần gán cũ', async () => {
    const { deps, admin } = await setup()
    const [before, after] = [await createStore(), await createStore()]
    const staff = await signIn(deps)
    await assignStores(staff.user.id, before)
    const broken = await failingAudit(deps, admin.user.id, 'audit-trung-3')
    broken.newId() // Sửa chỉ xin một id, cho audit.

    const change = updateUser(broken, admin.actor, staff.user.id, { fullName: 'Tên khác', storeIds: [after] })

    await expect(change).rejects.toThrow()
    expect(await userRow(staff.user.id)).toMatchObject({ fullName: staff.user.fullName })
    expect(await storesOf(staff.user.id)).toEqual([before])
  })

  it('Admin sửa được họ tên của mình nhưng không tự hạ quyền', async () => {
    const { deps, admin } = await setup()

    await updateUser(deps, admin.actor, admin.user.id, { fullName: 'Chủ tiệm', role: 'ADMIN' })
    const demote = updateUser(deps, admin.actor, admin.user.id, { role: 'USER' })

    await expect(demote).rejects.toMatchObject({ code: ErrorCode.CannotModifySelf })
    expect(await userRow(admin.user.id)).toMatchObject({ fullName: 'Chủ tiệm', role: 'ADMIN' })
  })

  it('R4: Admin vừa bị hạ quyền không hạ quyền lại được người kia', async () => {
    const { deps, admin } = await setup()
    const second = await signIn(deps, { role: 'ADMIN' })
    await updateUser(deps, admin.actor, second.user.id, { role: 'USER' })

    const revenge = updateUser(deps, second.actor, admin.user.id, { role: 'USER' })

    await expect(revenge).rejects.toMatchObject({ code: ErrorCode.Forbidden })
    expect(await userRow(admin.user.id)).toMatchObject({ role: 'ADMIN' })
    expect(await logsOf(admin.user.id)).toEqual([])
  })

  it('tài khoản hoặc cửa hàng không tồn tại: 404, không ghi audit', async () => {
    const { deps, admin } = await setup()
    const staff = await signIn(deps)

    const missingUser = updateUser(deps, admin.actor, 'khong-co', { fullName: 'x' })
    await expect(missingUser).rejects.toMatchObject({ code: ErrorCode.NotFound })
    const missingStore = updateUser(deps, admin.actor, staff.user.id, { storeIds: ['khong-co'] })
    await expect(missingStore).rejects.toMatchObject({ code: ErrorCode.NotFound })
    expect(await logsOf('khong-co')).toEqual([])
    expect(await logsOf(staff.user.id)).toEqual([])
  })
})

describe('mở khoá và đặt lại mật khẩu', () => {
  it('mở khoá thì đăng nhập lại được, phiên cũ vẫn mất hiệu lực', async () => {
    const { deps, admin } = await setup()
    const staff = await signIn(deps)
    await deactivateUser(deps, admin.actor, staff.user.id)

    await activateUser(deps, admin.actor, staff.user.id)

    expect(await userRow(staff.user.id)).toMatchObject({ isActive: true })
    expect(await resolveSession(deps, staff.token)).toBeNull()
    await expect(signInAs(deps, staff.user.username, PASSWORD)).resolves.toBeDefined()
    expect((await logsOf(staff.user.id)).map((log) => log.action).sort()).toEqual([
      'user.activate',
      'user.deactivate',
    ])
  })

  it('mở khoá tài khoản không tồn tại: 404', async () => {
    const { deps, admin } = await setup()

    await expect(activateUser(deps, admin.actor, 'khong-co')).rejects.toMatchObject({
      code: ErrorCode.NotFound,
    })
  })

  it('đặt lại mật khẩu: mật khẩu cũ hỏng, mọi phiên bị thu hồi', async () => {
    const { deps, clock, admin } = await setup()
    const staff = await signIn(deps)

    await resetPassword(deps, admin.actor, staff.user.id, { password: 'mat-khau-dat-lai' })

    expect(await sessionsOf(staff.user.id)).toMatchObject([{ revokedAt: clock.now }])
    await expect(signInAs(deps, staff.user.username, PASSWORD)).rejects.toMatchObject({
      code: ErrorCode.Unauthenticated,
    })
    await expect(signInAs(deps, staff.user.username, 'mat-khau-dat-lai')).resolves.toBeDefined()
    expect(await logsOf(staff.user.id)).toMatchObject([{ action: 'user.password.reset', payload: null }])
  })

  it('không tự đặt lại mật khẩu của mình; tài khoản không tồn tại: 404', async () => {
    const { deps, admin } = await setup()
    const values = { password: 'mat-khau-dat-lai' }

    await expect(resetPassword(deps, admin.actor, admin.user.id, values)).rejects.toMatchObject({
      code: ErrorCode.CannotModifySelf,
    })
    await expect(resetPassword(deps, admin.actor, 'khong-co', values)).rejects.toMatchObject({
      code: ErrorCode.NotFound,
    })
  })

  it('R2: ghi audit lỗi thì không đổi mật khẩu và không thu hồi phiên', async () => {
    const { deps, admin } = await setup()
    const staff = await signIn(deps)
    const broken = await failingAudit(deps, admin.user.id, 'audit-trung-4')
    broken.newId()

    const reset = resetPassword(broken, admin.actor, staff.user.id, { password: 'mat-khau-dat-lai' })

    await expect(reset).rejects.toThrow()
    expect((await userRow(staff.user.id))?.passwordHash).toBe(staff.user.passwordHash)
    expect(await sessionsOf(staff.user.id)).toMatchObject([{ revokedAt: null }])
  })

  it('R4: Admin vừa bị khoá không đặt lại được mật khẩu', async () => {
    const { deps, admin } = await setup()
    const staff = await signIn(deps)
    await db.update(users).set({ isActive: false }).where(eq(users.id, admin.user.id))

    const reset = resetPassword(deps, admin.actor, staff.user.id, { password: 'mat-khau-dat-lai' })

    await expect(reset).rejects.toMatchObject({ code: ErrorCode.Forbidden })
    expect(await sessionsOf(staff.user.id)).toMatchObject([{ revokedAt: null }])
  })
})

describe('danh sách tài khoản', () => {
  it('phân trang theo thứ tự tạo, kèm cửa hàng đang hoạt động, không có hash mật khẩu', async () => {
    const { deps, admin } = await setup()
    const storeId = await createStore()
    const values = input({ storeIds: [storeId] })
    const created = await createUser(deps, admin.actor, values)
    await assignStores(created.id, await createStore({ isActive: false }))

    const all = []
    let cursor: string | undefined
    do {
      const page = await listUsers(deps, { limit: 2, ...(cursor && { cursor }) })
      all.push(...page.items)
      cursor = page.nextCursor ?? undefined
    } while (cursor)

    expect(all.map((user) => user.id)).toEqual(all.map((user) => user.id).sort())
    expect(all.find((user) => user.id === created.id)).toEqual(created)
  })
})
