import { type CreateUserInput, DomainError, ErrorCode, type User } from '@kimhuyhoang/shared'
import { sql } from 'drizzle-orm'
import { runBatch } from '../../db/batch'
import { users } from '../../db/schema/users'
import { hashPassword } from '../../lib/password'
import { buildAuditLog } from '../audit'
import type { Actor, ServiceDeps } from '../deps'
import { allStoresUsable, assertStoresUsable, buildAssignStores } from './assignments'
import { actorStillAdmin, noLongerAllowed } from './guards'
import { getUser } from './list'

export async function createUser(
  deps: ServiceDeps,
  actor: Actor,
  { username, password, fullName, role, storeIds }: CreateUserInput,
): Promise<User> {
  const id = deps.newId()
  const passwordHash = await hashPassword(password)
  const assigned = role === 'ADMIN' ? [] : storeIds
  const allowed = sql`${actorStillAdmin(actor)} AND ${allStoresUsable(assigned)}`
  const entry = {
    action: 'user.create',
    entity: 'user',
    entityId: id,
    payload: { username, role, storeIds: assigned },
  }

  const [created] = await runBatch(
    deps.db,
    [
      deps.db
        .insert(users)
        // `insert().select(sql)` ghi theo thứ tự cột khai báo trong schema.
        .select(sql`SELECT ${id}, ${username}, ${passwordHash}, ${fullName}, ${role}, 1 WHERE ${allowed}`)
        .returning({ id: users.id }),
      buildAssignStores(deps, id, assigned, allowed),
      buildAuditLog(deps, actor, entry, allowed),
    ],
    {
      'users.username': () => new DomainError(ErrorCode.DuplicateUsername, 'Tên đăng nhập đã có người dùng'),
    },
  )
  if (created.length === 0) {
    // Chỉ đọc để chọn thông báo: các câu ghi ở trên đã quyết định không ghi gì.
    await assertStoresUsable(deps, assigned)
    throw noLongerAllowed()
  }
  return getUser(deps, id)
}
