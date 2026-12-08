import { and, eq, type SQLWrapper, sql } from 'drizzle-orm'
import { stores } from '../../db/schema/stores'
import { sessions, userStores, users } from '../../db/schema/users'

/** R12: điều kiện trên `stores` – còn hoạt động và người dùng được làm việc ở đó. */
export const usableStore = (userId: SQLWrapper | string, role: SQLWrapper | string) =>
  and(
    eq(stores.isActive, true),
    sql`(${role} = 'ADMIN' OR EXISTS (SELECT 1 FROM ${userStores}
      WHERE ${userStores.userId} = ${userId} AND ${userStores.storeId} = ${stores.id}))`,
  )

/**
 * Cửa hàng đang làm việc của một phiên, dùng trong truy vấn đã join `sessions` với `users`.
 * R12: lựa chọn đã lưu chỉ tính khi còn quyền. Chỉ tự chọn khi phiên chưa từng chọn: mất quyền
 * thì phải chọn lại, không lặng lẽ chuyển việc đang làm sang cửa hàng khác.
 */
export const workingStoreId = sql<string | null>`(SELECT CASE
    WHEN ${sessions.currentStoreId} IS NULL THEN CASE WHEN count(*) = 1 THEN max(${stores.id}) END
    WHEN max(${stores.id} = ${sessions.currentStoreId}) THEN ${sessions.currentStoreId}
  END FROM ${stores} WHERE ${usableStore(users.id, users.role)})`
