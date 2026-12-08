import {
  type CreateWarehouseInput,
  DomainError,
  ErrorCode,
  type UpdateWarehouseInput,
  type Warehouse,
  type WarehouseList,
  type PageQuery,
} from '@kimhuyhoang/shared'
import { asc, eq, gt, sql } from 'drizzle-orm'
import { runBatch } from '../../db/batch'
import { warehouses } from '../../db/schema/stores'
import { decodeIdCursor, toPage } from '../../lib/cursor'
import { buildAuditLog } from '../audit'
import type { Actor, ServiceDeps } from '../deps'
import { toWarehouse, warehouseExists, warehouseNotFound } from './rows'

export async function listWarehouses(
  { db }: ServiceDeps,
  { limit, cursor }: PageQuery,
): Promise<WarehouseList> {
  const rows = await db
    .select()
    .from(warehouses)
    .where(cursor ? gt(warehouses.id, decodeIdCursor(cursor)) : undefined)
    .orderBy(asc(warehouses.id))
    .limit(limit + 1)
  const page = toPage(rows, limit, (row) => ({ id: row.id }))
  return { ...page, items: page.items.map(toWarehouse) }
}

/** Kho bán hàng mặc định, đưa vào batch tạo cửa hàng. */
export const buildDefaultWarehouse = (
  { db, newId }: ServiceDeps,
  { storeId, name, address }: { storeId: string; name: string; address: string },
) =>
  db.insert(warehouses).values({
    id: newId(),
    storeId,
    name,
    address: address || null,
    isDefaultForStore: true,
  })

export async function createWarehouse(
  deps: ServiceDeps,
  actor: Actor,
  { storeId, name, address, allowNegativeStock }: CreateWarehouseInput,
): Promise<Warehouse> {
  const id = deps.newId()
  const allowed = sql`(${storeId} IS NULL OR EXISTS (SELECT 1 FROM stores
    WHERE stores.id = ${storeId} AND stores.is_active = 1))`
  const entry = {
    action: 'warehouse.create',
    entity: 'warehouse',
    entityId: id,
    payload: { storeId, name, address, allowNegativeStock },
  }

  const [[created]] = await runBatch(deps.db, [
    deps.db
      .insert(warehouses)
      // `insert().select(sql)` ghi theo thứ tự cột khai báo trong schema.
      .select(
        sql`SELECT ${id}, ${storeId}, ${name}, ${address || null}, 0, ${Number(allowNegativeStock)}, 1
          WHERE ${allowed}`,
      )
      .returning(),
    buildAuditLog(deps, actor, entry, allowed),
  ])
  if (!created) throw new DomainError(ErrorCode.NotFound, 'Không tìm thấy cửa hàng')
  return toWarehouse(created)
}

export async function updateWarehouse(
  deps: ServiceDeps,
  actor: Actor,
  id: string,
  input: UpdateWarehouseInput,
): Promise<Warehouse> {
  const { name, address, allowNegativeStock } = input
  const entry = { action: 'warehouse.update', entity: 'warehouse', entityId: id, payload: input }

  const [, [updated]] = await runBatch(deps.db, [
    buildAuditLog(deps, actor, entry, warehouseExists(id)),
    deps.db
      .update(warehouses)
      .set({
        ...(name !== undefined && { name }),
        ...(address !== undefined && { address: address || null }),
        ...(allowNegativeStock !== undefined && { allowNegativeStock }),
      })
      .where(eq(warehouses.id, id))
      .returning(),
  ])
  if (!updated) throw warehouseNotFound()
  return toWarehouse(updated)
}
