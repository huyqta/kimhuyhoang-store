import {
  type CreateStoreInput,
  DomainError,
  ErrorCode,
  type PageQuery,
  type Store,
  type StoreList,
  type UpdateStoreInput,
} from '@kimhuyhoang/shared'
import { and, asc, eq, gt, isNull, type SQL, sql } from 'drizzle-orm'
import { runBatch } from '../../db/batch'
import { stores } from '../../db/schema/stores'
import { sessions } from '../../db/schema/users'
import { decodeIdCursor, toPage } from '../../lib/cursor'
import { buildAuditLog } from '../audit'
import type { Actor, ServiceDeps } from '../deps'
import { buildDefaultWarehouse, storeIsEmpty } from '../warehouses'

export const toStore = (row: typeof stores.$inferSelect): Store => ({
  ...row,
  address: row.address ?? '',
  phone: row.phone ?? '',
  receiptFooter: row.receiptFooter ?? '',
})

const notFound = () => new DomainError(ErrorCode.NotFound, 'Không tìm thấy cửa hàng')

const storeExists = (id: string): SQL => sql`EXISTS (SELECT 1 FROM stores WHERE stores.id = ${id})`

const entryFor = (action: string, id: string, payload?: Record<string, unknown>) => ({
  action: `store.${action}`,
  entity: 'store',
  entityId: id,
  ...(payload && { payload }),
})

/**
 * Trước khi số cửa hàng dùng được tăng lên: phiên đang được chọn sẵn cửa hàng duy nhất thì ghi lại
 * lựa chọn, không thì người đang thao tác bị đẩy ra màn chọn cửa hàng.
 */
const buildKeepWorkingStore = ({ db }: ServiceDeps, actor: Actor) =>
  db
    .update(sessions)
    .set({ currentStoreId: actor.currentStoreId })
    .where(and(eq(sessions.id, actor.sessionId), isNull(sessions.currentStoreId)))

export async function listStores({ db }: ServiceDeps, { limit, cursor }: PageQuery): Promise<StoreList> {
  const rows = await db
    .select()
    .from(stores)
    .where(cursor ? gt(stores.id, decodeIdCursor(cursor)) : undefined)
    .orderBy(asc(stores.id))
    .limit(limit + 1)
  const page = toPage(rows, limit, (row) => ({ id: row.id }))
  return { ...page, items: page.items.map(toStore) }
}

export async function createStore(deps: ServiceDeps, actor: Actor, input: CreateStoreInput): Promise<Store> {
  const id = deps.newId()
  const { warehouseName, code, name, address, phone, receiptFooter } = input
  const store = { id, code, name, address, phone, receiptFooter, isActive: true }

  await runBatch(
    deps.db,
    [
      deps.db.insert(stores).values({
        ...store,
        address: address || null,
        phone: phone || null,
        receiptFooter: receiptFooter || null,
      }),
      buildDefaultWarehouse(deps, { storeId: id, name: warehouseName, address }),
      buildKeepWorkingStore(deps, actor),
      buildAuditLog(deps, actor, entryFor('create', id, input)),
    ],
    { 'stores.code': () => new DomainError(ErrorCode.DuplicateStoreCode, 'Mã cửa hàng đã được dùng') },
  )
  return store
}

export async function updateStore(
  deps: ServiceDeps,
  actor: Actor,
  id: string,
  input: UpdateStoreInput,
): Promise<Store> {
  const { name, address, phone, receiptFooter } = input

  const [, [updated]] = await runBatch(deps.db, [
    buildAuditLog(deps, actor, entryFor('update', id, input), storeExists(id)),
    deps.db
      .update(stores)
      .set({
        ...(name !== undefined && { name }),
        ...(address !== undefined && { address: address || null }),
        ...(phone !== undefined && { phone: phone || null }),
        ...(receiptFooter !== undefined && { receiptFooter: receiptFooter || null }),
      })
      .where(eq(stores.id, id))
      .returning(),
  ])
  if (!updated) throw notFound()
  return toStore(updated)
}

const buildSetActive = (
  { db }: ServiceDeps,
  { id, isActive, allowed }: { id: string; isActive: boolean; allowed: SQL },
) =>
  db
    .update(stores)
    .set({ isActive })
    .where(and(eq(stores.id, id), allowed))
    .returning({ id: stores.id })

export async function deactivateStore(deps: ServiceDeps, actor: Actor, id: string): Promise<void> {
  const allowed = sql`${storeExists(id)} AND ${storeIsEmpty(id)}`
  const [, changed] = await runBatch(deps.db, [
    buildAuditLog(deps, actor, entryFor('deactivate', id), allowed),
    buildSetActive(deps, { id, isActive: false, allowed }),
  ])
  if (changed.length > 0) return

  // Chỉ đọc để chọn thông báo: câu ghi đã quyết định không đổi gì.
  const found = await deps.db.select({ id: stores.id }).from(stores).where(eq(stores.id, id)).get()
  if (!found) throw notFound()
  throw new DomainError(ErrorCode.WarehouseHasStock, 'Kho của cửa hàng còn tồn nên chưa ngừng được')
}

export async function activateStore(deps: ServiceDeps, actor: Actor, id: string): Promise<void> {
  const allowed = storeExists(id)
  const [, , changed] = await runBatch(deps.db, [
    buildAuditLog(deps, actor, entryFor('activate', id), allowed),
    buildKeepWorkingStore(deps, actor),
    buildSetActive(deps, { id, isActive: true, allowed }),
  ])
  if (changed.length === 0) throw notFound()
}
