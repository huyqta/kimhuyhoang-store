import { ApiScope } from '@kimhuyhoang/shared'
import { and, eq, isNull, lte, or } from 'drizzle-orm'
import { apiTokens } from '../../db/schema/api-tokens'
import { stores } from '../../db/schema/stores'
import { users } from '../../db/schema/users'
import { hashToken } from '../../lib/session-token'
import type { Actor, ServiceDeps } from '../deps'
import { tokenStatus } from './status'

// Ghi lần dùng cuối thưa để bot gọi liên tục không ăn hết lượt ghi D1.
const TOUCH_AFTER_MS = 60_000

/**
 * R14: đọc DB ở mọi request nên thu hồi có tác dụng ngay. Token đóng vai nhân viên (không bao giờ
 * thấy giá vốn) của cửa hàng nó gắn vào (R12); chứng từ nó tạo đứng tên Admin đã tạo token.
 * `null` khi token không tồn tại hoặc không còn dùng được.
 */
export async function resolveApiToken(
  { db, now }: ServiceDeps,
  token: string,
): Promise<{ actor: Actor; scopes: ApiScope[] } | null> {
  const time = now()
  const row = await db
    .select({
      id: apiTokens.id,
      scopes: apiTokens.scopes,
      storeId: apiTokens.storeId,
      lastUsedAt: apiTokens.lastUsedAt,
      status: tokenStatus(time),
      userId: users.id,
      username: users.username,
      fullName: users.fullName,
    })
    .from(apiTokens)
    .innerJoin(users, eq(users.id, apiTokens.createdBy))
    .innerJoin(stores, eq(stores.id, apiTokens.storeId))
    .where(eq(apiTokens.tokenHash, await hashToken(token)))
    .get()
  if (row?.status !== 'ACTIVE') return null

  const { id, scopes, storeId, lastUsedAt, userId, username, fullName } = row
  if (lastUsedAt === null || lastUsedAt <= time - TOUCH_AFTER_MS) {
    const stale = or(isNull(apiTokens.lastUsedAt), lte(apiTokens.lastUsedAt, time - TOUCH_AFTER_MS))
    await db
      .update(apiTokens)
      .set({ lastUsedAt: time })
      .where(and(eq(apiTokens.id, id), stale))
  }
  return {
    scopes: ApiScope.array().parse(scopes),
    actor: {
      userId,
      username,
      fullName,
      role: 'USER',
      sessionId: '',
      currentStoreId: storeId,
      apiTokenId: id,
    },
  }
}
