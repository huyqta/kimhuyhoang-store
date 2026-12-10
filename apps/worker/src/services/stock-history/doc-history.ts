import type { StockDocList, StockDocQuery } from '@kimhuyhoang/shared'
import type { Actor, ServiceDeps } from '../deps'
import { readDocPage, workingStore } from '../inventory-docs'

/**
 * F6: lịch sử phiếu nhập / xuất / chuyển của cửa hàng đang làm việc (R12), mặc định mới nhất trước. Gồm
 * cả phiếu nháp và phiếu đã huỷ.
 */
export async function listStockDocs(
  { db }: ServiceDeps,
  actor: Actor,
  query: StockDocQuery,
): Promise<StockDocList> {
  const page = await readDocPage(db, { ...query, storeId: workingStore(actor) })
  return {
    ...page,
    items: page.items.map((row) => ({
      id: row.id,
      docNo: row.docNo,
      type: row.type,
      status: row.status,
      reason: row.reason,
      warehouseId: row.warehouseId,
      toWarehouseId: row.toWarehouseId,
      createdAt: row.createdAt,
      itemCount: row.itemCount,
    })),
  }
}
