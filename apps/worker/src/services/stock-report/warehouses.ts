import type { StockReportWarehouses } from '@kimhuyhoang/shared'
import { asc } from 'drizzle-orm'
import { warehousesIn } from '../../db/queries/stock-report'
import { warehouses } from '../../db/schema/stores'
import type { Actor, ServiceDeps } from '../deps'
import { storeScope } from './scope'

/** Kho cho ô lọc của báo cáo: Admin mọi kho, nhân viên chỉ kho của cửa hàng đang làm việc (R12). */
export async function listReportWarehouses(
  { db }: ServiceDeps,
  actor: Actor,
): Promise<StockReportWarehouses> {
  const items = await db
    .select({ id: warehouses.id, name: warehouses.name, storeId: warehouses.storeId })
    .from(warehouses)
    .where(warehousesIn({ storeId: storeScope(actor) }))
    .orderBy(asc(warehouses.name), asc(warehouses.id))
  return { items }
}
