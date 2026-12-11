import {
  DomainError,
  ErrorCode,
  type TransferDoc,
  type TransferDocList,
  type TransferDocQuery,
} from '@kimhuyhoang/shared'
import type { Database } from '../../db/client'
import type { Actor, ServiceDeps } from '../deps'
import { readDocPage } from './doc-page'
import { readSettledDoc, settledStatus, workingStore } from './rows'

export const transferDocNotFound = () =>
  new DomainError(ErrorCode.NotFound, 'Không tìm thấy phiếu chuyển kho')

/** Phiếu chuyển của cửa hàng nguồn; `undefined` khi không có hoặc thuộc cửa hàng khác (R12). */
export async function readTransferDoc(
  db: Database,
  storeId: string,
  id: string,
): Promise<TransferDoc | undefined> {
  const found = await readSettledDoc(db, storeId, id, 'TRANSFER')
  const toWarehouseId = found?.doc.toWarehouseId
  if (!found || !toWarehouseId) return undefined
  const { doc, items } = found
  return {
    id: doc.id,
    docNo: doc.docNo,
    status: settledStatus(doc.status),
    warehouseId: doc.warehouseId,
    toWarehouseId,
    note: doc.note,
    createdBy: doc.createdBy,
    createdAt: doc.createdAt,
    cancellation: doc.cancellation,
    items,
  }
}

export async function getTransferDoc({ db }: ServiceDeps, actor: Actor, id: string): Promise<TransferDoc> {
  const doc = await readTransferDoc(db, workingStore(actor), id)
  if (!doc) throw transferDocNotFound()
  return doc
}

export async function listTransferDocs(
  { db }: ServiceDeps,
  actor: Actor,
  query: TransferDocQuery,
): Promise<TransferDocList> {
  const page = await readDocPage(db, { ...query, storeId: workingStore(actor), type: 'TRANSFER' })
  return {
    ...page,
    items: page.items.flatMap((row) =>
      row.toWarehouseId
        ? [
            {
              id: row.id,
              docNo: row.docNo,
              status: settledStatus(row.status),
              warehouseId: row.warehouseId,
              toWarehouseId: row.toWarehouseId,
              createdAt: row.createdAt,
              itemCount: row.itemCount,
            },
          ]
        : [],
    ),
  }
}
