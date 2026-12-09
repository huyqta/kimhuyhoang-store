import type { StockDocList, StockDocQuery } from '@kimhuyhoang/shared'
import { and, desc, eq, gte, lt, or, sql } from 'drizzle-orm'
import { inventoryDocs } from '../../db/schema/inventory'
import { decodeCursor, toPage } from '../../lib/cursor'
import type { Actor, ServiceDeps } from '../deps'
import { workingStore } from '../inventory-docs'
import { dayWindow } from './date-range'

/**
 * F6: lịch sử phiếu nhập / xuất / chuyển của cửa hàng đang làm việc (R12), mới nhất trước. Gồm cả phiếu
 * nháp và phiếu đã huỷ. Kho lọc khớp kho chính hoặc kho đích của phiếu chuyển.
 */
export async function listStockDocs(
  { db }: ServiceDeps,
  actor: Actor,
  { limit, cursor, warehouseId, type, status, ...range }: StockDocQuery,
): Promise<StockDocList> {
  const storeId = workingStore(actor)
  const after = cursor ? decodeCursor(cursor) : undefined
  const { start, end } = dayWindow(range)
  const rows = await db
    .select({
      id: inventoryDocs.id,
      docNo: inventoryDocs.docNo,
      type: inventoryDocs.type,
      status: inventoryDocs.status,
      reason: inventoryDocs.reason,
      warehouseId: inventoryDocs.warehouseId,
      toWarehouseId: inventoryDocs.toWarehouseId,
      createdAt: inventoryDocs.createdAt,
      // Cột của bảng ngoài phải ghi đủ tên bảng: drizzle bỏ tiền tố trong subquery.
      itemCount: sql<number>`(SELECT count(*) FROM inventory_doc_items WHERE doc_id = inventory_docs.id)`,
    })
    .from(inventoryDocs)
    .where(
      and(
        eq(inventoryDocs.storeId, storeId),
        type && eq(inventoryDocs.type, type),
        status && eq(inventoryDocs.status, status),
        warehouseId === undefined
          ? undefined
          : or(eq(inventoryDocs.warehouseId, warehouseId), eq(inventoryDocs.toWarehouseId, warehouseId)),
        start === undefined ? undefined : gte(inventoryDocs.createdAt, start),
        end === undefined ? undefined : lt(inventoryDocs.createdAt, end),
        after && sql`(${inventoryDocs.createdAt}, ${inventoryDocs.id}) < (${after.time}, ${after.id})`,
      ),
    )
    .orderBy(desc(inventoryDocs.createdAt), desc(inventoryDocs.id))
    .limit(limit + 1)
  return toPage(rows, limit, (row) => ({ time: row.createdAt, id: row.id }))
}
