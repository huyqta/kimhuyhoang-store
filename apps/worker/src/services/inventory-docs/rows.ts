import { DomainError, ErrorCode, type ImportDoc, ImportReason } from '@kimhuyhoang/shared'
import { and, eq, isNull, or, sql } from 'drizzle-orm'
import type { Database } from '../../db/client'
import { products } from '../../db/schema/catalog'
import { inventoryDocItems, inventoryDocs } from '../../db/schema/inventory'
import { warehouses } from '../../db/schema/stores'
import type { Actor } from '../deps'

/** R12: cửa hàng của phiếu luôn lấy từ phiên. */
export function workingStore({ currentStoreId }: Actor): string {
  if (!currentStoreId) throw new DomainError(ErrorCode.Forbidden, 'Hãy chọn cửa hàng trước')
  return currentStoreId
}

export const docNotFound = () => new DomainError(ErrorCode.NotFound, 'Không tìm thấy phiếu nhập')

/**
 * Kho nhận phải đang hoạt động và thuộc cửa hàng (hoặc là kho tổng). Đọc trước chỉ để báo lỗi
 * thân thiện; khoá ngoại của batch vẫn chặn kho không tồn tại.
 */
export async function assertWarehouseEligible(db: Database, storeId: string, warehouseId: string) {
  const row = await db
    .select({ id: warehouses.id })
    .from(warehouses)
    .where(
      and(
        eq(warehouses.id, warehouseId),
        eq(warehouses.isActive, true),
        or(isNull(warehouses.storeId), eq(warehouses.storeId, storeId)),
      ),
    )
    .get()
  if (!row) {
    throw new DomainError(ErrorCode.WarehouseNotEligible, 'Kho không dùng được cho cửa hàng này')
  }
}

/**
 * R7: kho đích của phiếu chuyển chỉ cần đang hoạt động; có thể thuộc cửa hàng khác hoặc là kho tổng.
 * Đọc trước chỉ để báo lỗi thân thiện; khoá ngoại của batch vẫn chặn kho không tồn tại.
 */
export async function assertWarehouseActive(db: Database, warehouseId: string) {
  const row = await db
    .select({ id: warehouses.id })
    .from(warehouses)
    .where(and(eq(warehouses.id, warehouseId), eq(warehouses.isActive, true)))
    .get()
  if (!row) throw new DomainError(ErrorCode.WarehouseNotEligible, 'Kho đích không dùng được')
}

/** Phiếu nhập của cửa hàng; `undefined` khi không có hoặc thuộc cửa hàng khác. */
export async function readImportDoc(
  db: Database,
  storeId: string,
  id: string,
): Promise<ImportDoc | undefined> {
  const doc = await db
    .select()
    .from(inventoryDocs)
    .where(
      and(eq(inventoryDocs.id, id), eq(inventoryDocs.storeId, storeId), eq(inventoryDocs.type, 'IMPORT')),
    )
    .get()
  if (!doc) return undefined
  const items = await readDocItems(db, id)
  return {
    id: doc.id,
    docNo: doc.docNo,
    status: doc.status,
    reason: ImportReason.parse(doc.reason),
    warehouseId: doc.warehouseId,
    supplierName: doc.supplierName ?? '',
    note: doc.note ?? '',
    createdBy: doc.createdBy,
    createdAt: doc.createdAt,
    items,
  }
}

/** Dòng hàng của một phiếu kho, theo thứ tự người dùng nhập. */
async function readDocItems(db: Database, docId: string) {
  return (
    db
      .select({
        productId: inventoryDocItems.productId,
        productCode: products.code,
        productName: products.name,
        unit: products.unit,
        quantity: inventoryDocItems.quantity,
        unitPrice: inventoryDocItems.unitPrice,
      })
      .from(inventoryDocItems)
      .innerJoin(products, eq(products.id, inventoryDocItems.productId))
      .where(eq(inventoryDocItems.docId, docId))
      // rowid = thứ tự chèn của batch, tức thứ tự dòng người dùng nhập; id không đảm bảo thứ tự.
      .orderBy(sql`inventory_doc_items.rowid`)
  )
}

/** Phiếu xuất / chuyển (không có nháp) của cửa hàng cùng dòng hàng; `undefined` nếu không thấy (R12). */
export async function readSettledDoc(db: Database, storeId: string, id: string, type: 'EXPORT' | 'TRANSFER') {
  const doc = await db
    .select()
    .from(inventoryDocs)
    .where(and(eq(inventoryDocs.id, id), eq(inventoryDocs.storeId, storeId), eq(inventoryDocs.type, type)))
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
  return { doc: { ...doc, status: doc.status, note: doc.note ?? '' }, items }
}

/** Phiếu xuất / chuyển chỉ có hai trạng thái hiển thị. */
export const settledStatus = (status: string) => (status === 'CANCELLED' ? 'CANCELLED' : 'DONE')
