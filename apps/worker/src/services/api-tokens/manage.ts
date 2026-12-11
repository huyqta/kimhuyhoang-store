import {
  API_TOKEN_PREFIX,
  ApiScope,
  type ApiTokenList,
  type CreateApiTokenInput,
  type CreatedApiToken,
  DomainError,
  ErrorCode,
  type PageQuery,
} from '@kimhuyhoang/shared'
import { and, desc, eq, isNull, sql } from 'drizzle-orm'
import { runBatch } from '../../db/batch'
import { olderThan } from '../../db/queries/keyset'
import { apiTokens } from '../../db/schema/api-tokens'
import { stores } from '../../db/schema/stores'
import { users } from '../../db/schema/users'
import { decodeCursor, toPage } from '../../lib/cursor'
import { hashToken, newToken } from '../../lib/session-token'
import { buildAuditLog } from '../audit'
import { type Actor, requireAdmin, type ServiceDeps } from '../deps'
import { tokenStatus } from './status'

const DAY_MS = 86_400_000

/** R14: trả token gốc đúng một lần; DB chỉ giữ hash. */
export async function createApiToken(
  deps: ServiceDeps,
  actor: Actor,
  { name, storeId, scopes, expiresInDays }: CreateApiTokenInput,
): Promise<CreatedApiToken> {
  requireAdmin(actor)
  const { db } = deps
  const id = deps.newId()
  const token = `${API_TOKEN_PREFIX}${newToken()}`
  const now = deps.now()
  const expiresAt = expiresInDays === null ? null : now + expiresInDays * DAY_MS
  const storeIsActive = sql`EXISTS (SELECT 1 FROM ${stores}
    WHERE ${stores.id} = ${storeId} AND ${stores.isActive} = 1)`
  const entry = {
    action: 'api-token.create',
    entity: 'api-token',
    entityId: id,
    payload: { name, storeId, scopes, expiresAt },
  }

  const [inserted] = await runBatch(db, [
    // R4: cửa hàng được kiểm tra ngay trong câu ghi. Thứ tự cột theo schema.
    db
      .insert(apiTokens)
      .select(
        sql`SELECT ${id}, ${name}, ${await hashToken(token)}, ${JSON.stringify(scopes)}, ${storeId},
            ${actor.userId}, NULL, ${expiresAt}, NULL, ${now}
          WHERE ${storeIsActive}`,
      )
      .returning({ id: apiTokens.id }),
    buildAuditLog(deps, actor, entry, storeIsActive),
  ])
  if (inserted.length === 0) throw new DomainError(ErrorCode.NotFound, 'Không tìm thấy cửa hàng')
  return { id, token }
}

export async function listApiTokens(
  { db, now }: ServiceDeps,
  actor: Actor,
  { limit, cursor }: PageQuery,
): Promise<ApiTokenList> {
  requireAdmin(actor)
  const after = cursor
    ? olderThan({ time: apiTokens.createdAt, id: apiTokens.id }, decodeCursor(cursor))
    : undefined
  const rows = await db
    .select({
      id: apiTokens.id,
      name: apiTokens.name,
      scopes: apiTokens.scopes,
      storeId: apiTokens.storeId,
      storeName: stores.name,
      createdByName: users.fullName,
      status: tokenStatus(now()),
      createdAt: apiTokens.createdAt,
      lastUsedAt: apiTokens.lastUsedAt,
      expiresAt: apiTokens.expiresAt,
    })
    .from(apiTokens)
    .innerJoin(users, eq(users.id, apiTokens.createdBy))
    .innerJoin(stores, eq(stores.id, apiTokens.storeId))
    .where(after)
    .orderBy(desc(apiTokens.createdAt), desc(apiTokens.id))
    .limit(limit + 1)
  const { items, nextCursor } = toPage(rows, limit, (row) => ({ time: row.createdAt, id: row.id }))
  return { items: items.map((row) => ({ ...row, scopes: ApiScope.array().parse(row.scopes) })), nextCursor }
}

export async function revokeApiToken(deps: ServiceDeps, actor: Actor, id: string): Promise<void> {
  requireAdmin(actor)
  const { db, now } = deps
  const target = and(eq(apiTokens.id, id), isNull(apiTokens.revokedAt))
  const entry = { action: 'api-token.revoke', entity: 'api-token', entityId: id }
  const [, revoked] = await runBatch(db, [
    // Ghi audit trước khi thu hồi, cùng điều kiện: không có token phù hợp thì không ghi gì.
    buildAuditLog(deps, actor, entry, sql`EXISTS (SELECT 1 FROM ${apiTokens} WHERE ${target})`),
    db.update(apiTokens).set({ revokedAt: now() }).where(target).returning({ id: apiTokens.id }),
  ])
  if (revoked.length === 0) throw new DomainError(ErrorCode.NotFound, 'Không tìm thấy token')
}
