import { DomainError, ErrorCode, type StoreChoices } from '@kimhuyhoang/shared'
import { and, eq, sql } from 'drizzle-orm'
import { stores } from '../../db/schema/stores'
import { sessions } from '../../db/schema/users'
import type { Actor, ServiceDeps } from '../deps'
import { usableStore } from './access'

const LIST_LIMIT = 100

export async function listStoreChoices({ db }: ServiceDeps, actor: Actor): Promise<StoreChoices> {
  const items = await db
    .select({ id: stores.id, code: stores.code, name: stores.name })
    .from(stores)
    .where(usableStore(actor.userId, actor.role))
    .orderBy(stores.name)
    .limit(LIST_LIMIT)
  return { items, currentStoreId: actor.currentStoreId }
}

export async function selectStore({ db }: ServiceDeps, actor: Actor, storeId: string): Promise<void> {
  const target = and(eq(stores.id, storeId), usableStore(actor.userId, actor.role))
  // R4: việc gán và trạng thái cửa hàng được kiểm tra ngay trong câu ghi.
  const updated = await db
    .update(sessions)
    .set({ currentStoreId: storeId })
    .where(and(eq(sessions.id, actor.sessionId), sql`EXISTS (SELECT 1 FROM ${stores} WHERE ${target})`))
    .returning({ id: sessions.id })
  // R12: không tiết lộ cửa hàng không được gán có tồn tại hay không.
  if (updated.length === 0) throw new DomainError(ErrorCode.NotFound, 'Không tìm thấy cửa hàng')
}
