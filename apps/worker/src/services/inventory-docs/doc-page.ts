import { and, desc, eq, sql } from 'drizzle-orm'
import type { Database } from '../../db/client'
import { inventoryDocs } from '../../db/schema/inventory'
import { decodeCursor, toPage } from '../../lib/cursor'

interface DocPageQuery {
  limit: number
  cursor?: string | undefined
  status?: 'DRAFT' | 'DONE' | 'CANCELLED' | undefined
}

/** Một trang phiếu kho của cửa hàng theo loại, mới nhất trước (R12: cửa hàng lấy từ phiên). */
export async function readDocPage(
  db: Database,
  storeId: string,
  type: 'IMPORT' | 'EXPORT' | 'TRANSFER',
  { limit, cursor, status }: DocPageQuery,
) {
  const after = cursor ? decodeCursor(cursor) : undefined
  const rows = await db
    .select({
      id: inventoryDocs.id,
      docNo: inventoryDocs.docNo,
      status: inventoryDocs.status,
      reason: inventoryDocs.reason,
      warehouseId: inventoryDocs.warehouseId,
      toWarehouseId: inventoryDocs.toWarehouseId,
      supplierName: sql<string>`coalesce(${inventoryDocs.supplierName}, '')`,
      createdAt: inventoryDocs.createdAt,
      // Cột của bảng ngoài phải ghi đủ tên bảng: drizzle bỏ tiền tố trong subquery.
      itemCount: sql<number>`(SELECT count(*) FROM inventory_doc_items WHERE doc_id = inventory_docs.id)`,
    })
    .from(inventoryDocs)
    .where(
      and(
        eq(inventoryDocs.storeId, storeId),
        eq(inventoryDocs.type, type),
        status && eq(inventoryDocs.status, status),
        after && sql`(${inventoryDocs.createdAt}, ${inventoryDocs.id}) < (${after.time}, ${after.id})`,
      ),
    )
    .orderBy(desc(inventoryDocs.createdAt), desc(inventoryDocs.id))
    .limit(limit + 1)
  return toPage(rows, limit, (row) => ({ time: row.createdAt, id: row.id }))
}
