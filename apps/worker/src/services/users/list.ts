import type { PageQuery, User, UserList } from '@kimhuyhoang/shared'
import { asc, eq, gt, sql } from 'drizzle-orm'
import { users } from '../../db/schema/users'
import { decodeIdCursor, toPage } from '../../lib/cursor'
import type { ServiceDeps } from '../deps'
import { userNotFound } from './guards'

// Tên bảng viết thẳng: trong cột của select một bảng, Drizzle bỏ tiền tố bảng nên `users.id`
// sẽ thành `id` và khớp nhầm cột của `stores`.
const activeStoreIds = sql`(SELECT json_group_array(us.store_id) FROM user_stores AS us
  JOIN stores AS s ON s.id = us.store_id
  WHERE us.user_id = users.id AND s.is_active = 1)`.mapWith((value: string) => JSON.parse(value) as string[])

// Liệt kê từng cột để hash mật khẩu không bao giờ ra khỏi DB.
const columns = {
  id: users.id,
  username: users.username,
  fullName: users.fullName,
  role: users.role,
  isActive: users.isActive,
  storeIds: activeStoreIds,
}

export async function listUsers({ db }: ServiceDeps, { limit, cursor }: PageQuery): Promise<UserList> {
  const rows = await db
    .select(columns)
    .from(users)
    .where(cursor ? gt(users.id, decodeIdCursor(cursor)) : undefined)
    .orderBy(asc(users.id))
    .limit(limit + 1)
  return toPage(rows, limit, (row) => ({ id: row.id }))
}

export async function getUser({ db }: ServiceDeps, id: string): Promise<User> {
  const user = await db.select(columns).from(users).where(eq(users.id, id)).get()
  if (!user) throw userNotFound()
  return user
}
