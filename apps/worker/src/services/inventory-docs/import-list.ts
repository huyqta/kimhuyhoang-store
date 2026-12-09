import type { ImportDoc, ImportDocList, ImportDocQuery } from '@kimhuyhoang/shared'
import { and, desc, eq, sql } from 'drizzle-orm'
import { inventoryDocs } from '../../db/schema/inventory'
import { decodeCursor, toPage } from '../../lib/cursor'
import type { Actor, ServiceDeps } from '../deps'
import { docNotFound, readImportDoc, workingStore } from './rows'

export async function getImportDoc({ db }: ServiceDeps, actor: Actor, id: string): Promise<ImportDoc> {
  const doc = await readImportDoc(db, workingStore(actor), id)
  if (!doc) throw docNotFound()
  return doc
}

export async function listImportDocs(
  { db }: ServiceDeps,
  actor: Actor,
  { limit, cursor, status }: ImportDocQuery,
): Promise<ImportDocList> {
  const storeId = workingStore(actor)
  const after = cursor ? decodeCursor(cursor) : undefined
  const rows = await db
    .select({
      id: inventoryDocs.id,
      docNo: inventoryDocs.docNo,
      status: inventoryDocs.status,
      reason: inventoryDocs.reason,
      warehouseId: inventoryDocs.warehouseId,
      supplierName: sql<string>`coalesce(${inventoryDocs.supplierName}, '')`,
      createdAt: inventoryDocs.createdAt,
      // Cột của bảng ngoài phải ghi đủ tên bảng: drizzle bỏ tiền tố trong subquery.
      itemCount: sql<number>`(SELECT count(*) FROM inventory_doc_items WHERE doc_id = inventory_docs.id)`,
    })
    .from(inventoryDocs)
    .where(
      and(
        eq(inventoryDocs.storeId, storeId),
        eq(inventoryDocs.type, 'IMPORT'),
        status && eq(inventoryDocs.status, status),
        after && sql`(${inventoryDocs.createdAt}, ${inventoryDocs.id}) < (${after.time}, ${after.id})`,
      ),
    )
    .orderBy(desc(inventoryDocs.createdAt), desc(inventoryDocs.id))
    .limit(limit + 1)
  const page = toPage(rows, limit, (row) => ({ time: row.createdAt, id: row.id }))
  return {
    ...page,
    items: page.items.map((row) => ({ ...row, reason: row.reason as ImportDoc['reason'] })),
  }
}
