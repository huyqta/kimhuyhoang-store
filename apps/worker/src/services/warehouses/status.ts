import { DomainError, ErrorCode } from '@kimhuyhoang/shared'
import { and, eq, ne, sql } from 'drizzle-orm'
import { runBatch } from '../../db/batch'
import { warehouses } from '../../db/schema/stores'
import { buildAuditLog } from '../audit'
import type { Actor, ServiceDeps } from '../deps'
import { warehouseIsEmpty } from './conditions'
import { warehouseExists, warehouseNotFound } from './rows'

const entryFor = (action: string, id: string) => ({
  action: `warehouse.${action}`,
  entity: 'warehouse',
  entityId: id,
})

/** Chỉ đọc để chọn thông báo: câu ghi đã quyết định không đổi gì. */
async function findWarehouse({ db }: ServiceDeps, id: string) {
  const row = await db.select().from(warehouses).where(eq(warehouses.id, id)).get()
  if (!row) throw warehouseNotFound()
  return row
}

export async function deactivateWarehouse(deps: ServiceDeps, actor: Actor, id: string): Promise<void> {
  // Cửa hàng phải luôn còn kho mặc định.
  const allowed = sql`EXISTS (SELECT 1 FROM warehouses WHERE warehouses.id = ${id}
    AND warehouses.is_default_for_store = 0) AND ${warehouseIsEmpty(id)}`

  const [, changed] = await runBatch(deps.db, [
    buildAuditLog(deps, actor, entryFor('deactivate', id), allowed),
    deps.db
      .update(warehouses)
      .set({ isActive: false })
      .where(and(eq(warehouses.id, id), allowed))
      .returning({ id: warehouses.id }),
  ])
  if (changed.length > 0) return

  const { isDefaultForStore } = await findWarehouse(deps, id)
  if (isDefaultForStore) {
    throw new DomainError(
      ErrorCode.DefaultWarehouseRequired,
      'Đây là kho mặc định. Hãy đặt kho khác làm mặc định trước',
    )
  }
  throw new DomainError(ErrorCode.WarehouseHasStock, 'Kho còn tồn nên chưa ngừng được')
}

export async function activateWarehouse(deps: ServiceDeps, actor: Actor, id: string): Promise<void> {
  const [, changed] = await runBatch(deps.db, [
    buildAuditLog(deps, actor, entryFor('activate', id), warehouseExists(id)),
    deps.db
      .update(warehouses)
      .set({ isActive: true })
      .where(eq(warehouses.id, id))
      .returning({ id: warehouses.id }),
  ])
  if (changed.length === 0) throw warehouseNotFound()
}

export async function setDefaultWarehouse(deps: ServiceDeps, actor: Actor, id: string): Promise<void> {
  const eligible = sql`EXISTS (SELECT 1 FROM warehouses AS target WHERE target.id = ${id}
    AND target.is_active = 1 AND target.store_id IS NOT NULL)`
  const sameStore = sql`${warehouses.storeId} = (SELECT t.store_id FROM warehouses AS t WHERE t.id = ${id})`

  const [, , changed] = await runBatch(deps.db, [
    buildAuditLog(deps, actor, entryFor('set-default', id), eligible),
    // Bỏ mặc định cũ trước: chỉ mục duy nhất không cho hai kho mặc định dù chỉ trong chốc lát.
    deps.db
      .update(warehouses)
      .set({ isDefaultForStore: false })
      .where(and(sameStore, ne(warehouses.id, id), eligible)),
    deps.db
      .update(warehouses)
      .set({ isDefaultForStore: true })
      .where(and(eq(warehouses.id, id), eligible))
      .returning({ id: warehouses.id }),
  ])
  if (changed.length > 0) return

  await findWarehouse(deps, id)
  throw new DomainError(
    ErrorCode.WarehouseNotEligible,
    'Chỉ kho đang dùng của một cửa hàng mới làm mặc định được',
  )
}
