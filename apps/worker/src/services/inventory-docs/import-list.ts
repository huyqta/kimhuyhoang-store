import type { ImportDoc, ImportDocList, ImportDocQuery } from '@kimhuyhoang/shared'
import type { Actor, ServiceDeps } from '../deps'
import { readDocPage } from './doc-page'
import { docNotFound, readImportDoc, workingStore } from './rows'

export async function getImportDoc({ db }: ServiceDeps, actor: Actor, id: string): Promise<ImportDoc> {
  const doc = await readImportDoc(db, workingStore(actor), id)
  if (!doc) throw docNotFound()
  return doc
}

export async function listImportDocs(
  { db }: ServiceDeps,
  actor: Actor,
  query: ImportDocQuery,
): Promise<ImportDocList> {
  const page = await readDocPage(db, { ...query, storeId: workingStore(actor), type: 'IMPORT' })
  return {
    ...page,
    items: page.items.map((row) => ({
      id: row.id,
      docNo: row.docNo,
      status: row.status,
      reason: row.reason as ImportDoc['reason'],
      warehouseId: row.warehouseId,
      supplierName: row.supplierName,
      createdAt: row.createdAt,
      itemCount: row.itemCount,
    })),
  }
}
