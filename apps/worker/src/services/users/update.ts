import { DomainError, ErrorCode, type UpdateUserInput, type User } from '@kimhuyhoang/shared'
import { and, eq, sql } from 'drizzle-orm'
import { runBatch } from '../../db/batch'
import { users } from '../../db/schema/users'
import { buildAuditLog } from '../audit'
import type { Actor, ServiceDeps } from '../deps'
import { allStoresUsable, assertStoresUsable, buildAssignStores, buildUnassignStores } from './assignments'
import { actorStillAdmin, noLongerAllowed } from './guards'
import { getUser } from './list'

export async function updateUser(
  deps: ServiceDeps,
  actor: Actor,
  userId: string,
  input: UpdateUserInput,
): Promise<User> {
  const { fullName, role } = input
  // Admin thấy tất cả nên cửa hàng gửi kèm không được xét, giống lúc tạo.
  const storeIds = role === 'ADMIN' ? [] : input.storeIds
  // Tự hạ quyền có thể làm mất Admin cuối cùng.
  if (userId === actor.userId && role === 'USER') {
    throw new DomainError(ErrorCode.CannotModifySelf, 'Không thể tự đổi vai trò của mình')
  }

  const exists = sql`EXISTS (SELECT 1 FROM users WHERE users.id = ${userId})`
  const allowed = sql`${actorStillAdmin(actor)} AND ${allStoresUsable(storeIds ?? [])} AND ${exists}`
  const entry = {
    action: 'user.update',
    entity: 'user',
    entityId: userId,
    payload: { ...input, ...(storeIds && { storeIds }) },
  }

  const [updated] = await runBatch(deps.db, [
    deps.db
      .update(users)
      // Cột không gửi lên giữ nguyên giá trị cũ.
      .set({ fullName: fullName ?? sql`full_name`, role: role ?? sql`role` })
      .where(and(eq(users.id, userId), allowed))
      .returning({ id: users.id }),
    buildUnassignStores(deps, userId, storeIds !== undefined, allowed),
    buildAssignStores(deps, userId, storeIds ?? [], allowed),
    buildAuditLog(deps, actor, entry, allowed),
  ])
  if (updated.length === 0) {
    // Chỉ đọc để chọn thông báo: các câu ghi ở trên đã quyết định không ghi gì.
    await getUser(deps, userId)
    await assertStoresUsable(deps, storeIds ?? [])
    throw noLongerAllowed()
  }
  return getUser(deps, userId)
}
