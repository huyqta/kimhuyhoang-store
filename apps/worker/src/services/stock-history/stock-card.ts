import { DomainError, ErrorCode, type StockCard, type StockCardQuery } from '@kimhuyhoang/shared'
import { and, desc, eq, gte, isNull, lt, or, sql } from 'drizzle-orm'
import { dayWindow } from '../../lib/date-range'
import { inventoryDocs, stockMovements } from '../../db/schema/inventory'
import { invoices } from '../../db/schema/sales'
import { stock } from '../../db/schema/stock'
import { warehouses } from '../../db/schema/stores'
import { decodeIdCursor, toPage } from '../../lib/cursor'
import type { Actor, ServiceDeps } from '../deps'
import { workingStore } from '../inventory-docs'

/**
 * F6, R1: thẻ kho của một hàng trong một kho, mới nhất trước. Sắp theo `rowid` (thứ tự ghi sổ) chứ không
 * theo thời gian: các dòng của cùng một chứng từ có chung mili giây. Kho phải thuộc cửa hàng đang làm
 * việc hoặc là kho tổng (R12).
 */
export async function getStockCard(
  { db }: ServiceDeps,
  actor: Actor,
  { limit, cursor, productId, warehouseId, ...range }: StockCardQuery,
): Promise<StockCard> {
  const storeId = workingStore(actor)
  const visible = await db
    .select({ id: warehouses.id })
    .from(warehouses)
    .where(
      and(eq(warehouses.id, warehouseId), or(isNull(warehouses.storeId), eq(warehouses.storeId, storeId))),
    )
    .get()
  if (!visible) throw new DomainError(ErrorCode.NotFound, 'Không tìm thấy kho')

  const after = cursor ? Number(decodeIdCursor(cursor)) : undefined
  if (after !== undefined && !Number.isSafeInteger(after)) {
    throw new DomainError(ErrorCode.ValidationError, 'Cursor không hợp lệ')
  }
  const { start, end } = dayWindow(range)
  const [rows, current] = await Promise.all([
    db
      .select({
        rowid: sql<number>`stock_movements.rowid`,
        id: stockMovements.id,
        createdAt: stockMovements.createdAt,
        quantityChange: stockMovements.quantityChange,
        quantityAfter: stockMovements.quantityAfter,
        refType: stockMovements.refType,
        refId: stockMovements.refId,
        docNo: sql<string>`coalesce(${inventoryDocs.docNo}, ${invoices.invoiceNo})`,
        docType: inventoryDocs.type,
        invoiceType: invoices.type,
        // R5: mỗi (chứng từ, hàng, kho) có đúng một dòng gốc; dòng ghi sổ sau nó của chứng từ đã huỷ là
        // bút toán đảo.
        isReversal: sql<number>`(coalesce(${inventoryDocs.status}, ${invoices.status}) = 'CANCELLED'
          AND stock_movements.rowid > (
          SELECT min(first.rowid) FROM stock_movements AS first
          WHERE first.ref_id = stock_movements.ref_id
            AND first.product_id = stock_movements.product_id
            AND first.warehouse_id = stock_movements.warehouse_id))`,
      })
      .from(stockMovements)
      // R12: không lọc phiếu theo cửa hàng – chỉ Admin xem thẻ kho, và phiếu của cửa hàng khác (chuyển
      // đến, hoặc qua kho tổng) vẫn đổi tồn của kho đang xem.
      .leftJoin(
        inventoryDocs,
        and(eq(stockMovements.refType, 'INVENTORY_DOC'), eq(inventoryDocs.id, stockMovements.refId)),
      )
      .leftJoin(invoices, and(eq(stockMovements.refType, 'INVOICE'), eq(invoices.id, stockMovements.refId)))
      .where(
        and(
          eq(stockMovements.productId, productId),
          eq(stockMovements.warehouseId, warehouseId),
          start === undefined ? undefined : gte(stockMovements.createdAt, start),
          end === undefined ? undefined : lt(stockMovements.createdAt, end),
          after === undefined ? undefined : sql`stock_movements.rowid < ${after}`,
        ),
      )
      .orderBy(desc(sql`stock_movements.rowid`))
      .limit(limit + 1),
    db
      .select({ quantity: stock.quantity })
      .from(stock)
      .where(and(eq(stock.productId, productId), eq(stock.warehouseId, warehouseId)))
      .get(),
  ])
  const page = toPage(rows, limit, (row) => ({ id: String(row.rowid) }))
  return {
    items: page.items.map((row) => ({
      id: row.id,
      createdAt: row.createdAt,
      quantityChange: row.quantityChange,
      quantityAfter: row.quantityAfter,
      refType: row.refType,
      refId: row.refId,
      docNo: row.docNo,
      docType: row.docType,
      isReturn: row.invoiceType === 'RETURN',
      isReversal: row.isReversal === 1,
    })),
    nextCursor: page.nextCursor,
    currentQuantity: current?.quantity ?? 0,
  }
}
