import { type SQL, sql } from 'drizzle-orm'
import { apiTokens } from '../../db/schema/api-tokens'
import { stores } from '../../db/schema/stores'
import { users } from '../../db/schema/users'
import type { ApiTokenStatus } from '@kimhuyhoang/shared'

/**
 * R14: trạng thái của token, dùng trong truy vấn đã join `users` (người tạo) và `stores`.
 * Một biểu thức cho cả xác thực lẫn danh sách, để màn hình không báo "đang dùng được" cho token
 * mà API từ chối.
 */
export const tokenStatus = (now: number): SQL<ApiTokenStatus> => sql`CASE
  WHEN ${apiTokens.revokedAt} IS NOT NULL THEN 'REVOKED'
  WHEN ${apiTokens.expiresAt} <= ${now} THEN 'EXPIRED'
  WHEN NOT (${users.isActive} = 1 AND ${users.role} = 'ADMIN' AND ${stores.isActive} = 1) THEN 'DISABLED'
  ELSE 'ACTIVE'
END`
