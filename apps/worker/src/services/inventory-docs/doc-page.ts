import { count, sql } from 'drizzle-orm'
import { runBatch } from '../../db/batch'
import type { Database } from '../../db/client'
import { type DocListFilter, docListClauses } from '../../db/queries/doc-list'
import { inventoryDocs } from '../../db/schema/inventory'

type DocPageQuery = DocListFilter & { page: number; pageSize: number }

/** Một trang phiếu kho kèm tổng số dòng khớp bộ lọc (ADR 0008). Hai câu đọc chạy trong một batch. */
export async function readDocPage(db: Database, { page, pageSize, ...filter }: DocPageQuery) {
  const { where, orderBy } = docListClauses(filter)
  const [counted, items] = await runBatch(db, [
    db.select({ total: count() }).from(inventoryDocs).where(where),
    db
      .select({
        id: inventoryDocs.id,
        docNo: inventoryDocs.docNo,
        type: inventoryDocs.type,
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
      .where(where)
      .orderBy(...orderBy)
      .limit(pageSize)
      .offset((page - 1) * pageSize),
  ])
  return { items, total: counted[0]?.total ?? 0, page, pageSize }
}
