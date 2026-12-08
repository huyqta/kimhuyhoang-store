import { DomainError, ErrorCode } from '@kimhuyhoang/shared'
import { and, eq, type SQL, sql } from 'drizzle-orm'
import { stores } from '../../db/schema/stores'
import { userStores, users } from '../../db/schema/users'
import type { ServiceDeps } from '../deps'

// Một tham số JSON thay cho danh sách `IN (?, …)`: D1 giới hạn số tham số mỗi câu.
const listed = (storeIds: string[]) =>
  sql`${stores.id} IN (SELECT value FROM json_each(${JSON.stringify(storeIds)}))`

/** R4: đúng khi mọi cửa hàng được gán đang hoạt động, kiểm tra ngay trong câu ghi. */
export const allStoresUsable = (storeIds: string[]): SQL =>
  sql`(SELECT count(*) FROM ${stores} WHERE ${stores.isActive} = 1 AND ${listed(storeIds)}) = ${storeIds.length}`

export async function assertStoresUsable({ db }: ServiceDeps, storeIds: string[]): Promise<void> {
  const found = await db
    .select({ id: stores.id })
    .from(stores)
    .where(and(eq(stores.isActive, true), listed(storeIds)))
  if (found.length < storeIds.length) {
    throw new DomainError(ErrorCode.NotFound, 'Không tìm thấy cửa hàng')
  }
}

/** Gán thêm cửa hàng cho nhân viên; Admin thấy tất cả nên không ghi gì. */
export const buildAssignStores = ({ db }: ServiceDeps, userId: string, storeIds: string[], when: SQL) =>
  db.insert(userStores).select(
    sql`SELECT ${users.id}, ${stores.id} FROM ${users}, ${stores}
      WHERE ${users.id} = ${userId} AND ${users.role} = 'USER' AND ${listed(storeIds)} AND ${when}`,
  )

/**
 * Bỏ phần gán trước khi ghi lại. Phần gán ở cửa hàng đang ngừng được giữ (giao diện không hiện
 * để chọn), trừ khi tài khoản là Admin. `replace` sai thì chỉ bỏ phần gán của Admin.
 */
export const buildUnassignStores = ({ db }: ServiceDeps, userId: string, replace: boolean, when: SQL) => {
  const isAdmin = sql`EXISTS (SELECT 1 FROM ${users} WHERE ${users.id} = ${userId} AND ${users.role} = 'ADMIN')`
  const atActiveStore = sql`${userStores.storeId} IN
    (SELECT ${stores.id} FROM ${stores} WHERE ${stores.isActive} = 1)`
  const removable = replace ? sql`(${isAdmin} OR ${atActiveStore})` : isAdmin
  return db.delete(userStores).where(and(eq(userStores.userId, userId), removable, when))
}
