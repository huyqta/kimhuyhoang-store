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
  const page = await readDocPage(db, workingStore(actor), 'IMPORT', query)
  return {
    ...page,
    items: page.items.map((row) => ({ ...row, reason: row.reason as ImportDoc['reason'] })),
  }
}
