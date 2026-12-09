import {
  DomainError,
  type ExportDoc,
  type ExportDocList,
  type ExportDocQuery,
  ErrorCode,
  ExportReason,
} from '@kimhuyhoang/shared'
import { and, eq } from 'drizzle-orm'
import type { Database } from '../../db/client'
import { inventoryDocs } from '../../db/schema/inventory'
import type { Actor, ServiceDeps } from '../deps'
import { readDocPage } from './doc-page'
import { readDocItems, workingStore } from './rows'

export const exportDocNotFound = () => new DomainError(ErrorCode.NotFound, 'Không tìm thấy phiếu xuất')

/** Phiếu xuất của cửa hàng; `undefined` khi không có hoặc thuộc cửa hàng khác (R12). */
export async function readExportDoc(
  db: Database,
  storeId: string,
  id: string,
): Promise<ExportDoc | undefined> {
  const doc = await db
    .select()
    .from(inventoryDocs)
    .where(
      and(eq(inventoryDocs.id, id), eq(inventoryDocs.storeId, storeId), eq(inventoryDocs.type, 'EXPORT')),
    )
    .get()
  if (!doc || doc.status === 'DRAFT') return undefined
  const items = (await readDocItems(db, id)).map(
    ({ productId, productCode, productName, unit, quantity }) => ({
      productId,
      productCode,
      productName,
      unit,
      quantity,
    }),
  )
  return {
    id: doc.id,
    docNo: doc.docNo,
    status: doc.status,
    reason: ExportReason.parse(doc.reason),
    warehouseId: doc.warehouseId,
    note: doc.note ?? '',
    createdBy: doc.createdBy,
    createdAt: doc.createdAt,
    items,
  }
}

export async function getExportDoc({ db }: ServiceDeps, actor: Actor, id: string): Promise<ExportDoc> {
  const doc = await readExportDoc(db, workingStore(actor), id)
  if (!doc) throw exportDocNotFound()
  return doc
}

export async function listExportDocs(
  { db }: ServiceDeps,
  actor: Actor,
  query: ExportDocQuery,
): Promise<ExportDocList> {
  const page = await readDocPage(db, workingStore(actor), 'EXPORT', query)
  return {
    ...page,
    items: page.items.map((row) => ({
      id: row.id,
      docNo: row.docNo,
      status: row.status === 'CANCELLED' ? 'CANCELLED' : 'DONE',
      reason: ExportReason.parse(row.reason),
      warehouseId: row.warehouseId,
      createdAt: row.createdAt,
      itemCount: row.itemCount,
    })),
  }
}
