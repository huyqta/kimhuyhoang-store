import { DomainError, ErrorCode, type StockValueQuery } from '@kimhuyhoang/shared'
import { type StockReportFilter, warehousesIn } from '../../db/queries/stock-report'
import { warehouses } from '../../db/schema/stores'
import type { Actor, ServiceDeps } from '../deps'
import { workingStore } from '../inventory-docs'

/** R12: nhân viên luôn bị giới hạn ở cửa hàng trong phiên; chỉ Admin được chọn cửa hàng. */
export const storeScope = (actor: Actor, requested?: string) =>
  actor.role === 'ADMIN' ? requested : workingStore(actor)

/** R12: số liệu chỉ dành cho Admin; service tự kiểm tra, không dựa vào route. */
export function requireAdmin(actor: Actor): void {
  if (actor.role !== 'ADMIN') throw new DomainError(ErrorCode.Forbidden, 'Không có quyền')
}

/** Bộ lọc đã áp quyền. Kho ngoài phạm vi được báo là không tìm thấy (R12). */
export async function filterFor(
  { db }: ServiceDeps,
  actor: Actor,
  { storeId, warehouseId, categoryId }: StockValueQuery,
): Promise<StockReportFilter> {
  const filter = { storeId: storeScope(actor, storeId), warehouseId, categoryId }
  if (warehouseId) {
    const visible = await db.select({ id: warehouses.id }).from(warehouses).where(warehousesIn(filter)).get()
    if (!visible) throw new DomainError(ErrorCode.NotFound, 'Không tìm thấy kho')
  }
  return filter
}
