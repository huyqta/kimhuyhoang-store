import {
  DomainError,
  type ExportDoc,
  type ExportDocList,
  type ExportDocQuery,
  ErrorCode,
  ExportReason,
} from '@kimhuyhoang/shared'
import type { Database } from '../../db/client'
import type { Actor, ServiceDeps } from '../deps'
import { readDocPage } from './doc-page'
import { readSettledDoc, settledStatus, workingStore } from './rows'

export const exportDocNotFound = () => new DomainError(ErrorCode.NotFound, 'Không tìm thấy phiếu xuất')

/** Phiếu xuất của cửa hàng; `undefined` khi không có hoặc thuộc cửa hàng khác (R12). */
export async function readExportDoc(
  db: Database,
  storeId: string,
  id: string,
): Promise<ExportDoc | undefined> {
  const found = await readSettledDoc(db, storeId, id, 'EXPORT')
  if (!found) return undefined
  const { doc, items } = found
  return {
    id: doc.id,
    docNo: doc.docNo,
    status: settledStatus(doc.status),
    reason: ExportReason.parse(doc.reason),
    warehouseId: doc.warehouseId,
    note: doc.note,
    createdBy: doc.createdBy,
    createdAt: doc.createdAt,
    cancellation: doc.cancellation,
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
  const page = await readDocPage(db, { ...query, storeId: workingStore(actor), type: 'EXPORT' })
  return {
    ...page,
    items: page.items.map((row) => ({
      id: row.id,
      docNo: row.docNo,
      status: settledStatus(row.status),
      reason: ExportReason.parse(row.reason),
      warehouseId: row.warehouseId,
      createdAt: row.createdAt,
      itemCount: row.itemCount,
    })),
  }
}
