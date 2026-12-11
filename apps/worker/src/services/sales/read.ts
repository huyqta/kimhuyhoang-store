import { DomainError, ErrorCode, type Invoice } from '@kimhuyhoang/shared'
import { and, eq, sql } from 'drizzle-orm'
import type { Database } from '../../db/client'
import { products } from '../../db/schema/catalog'
import { invoiceItems, invoices } from '../../db/schema/sales'
import { warehouses } from '../../db/schema/stores'
import type { Actor } from '../deps'

/** F2: hoá đơn trừ tồn ở kho bán hàng mặc định của cửa hàng. */
export async function sellingWarehouse(db: Database, storeId: string): Promise<string> {
  const row = await db
    .select({ id: warehouses.id })
    .from(warehouses)
    .where(
      and(
        eq(warehouses.storeId, storeId),
        eq(warehouses.isDefaultForStore, true),
        eq(warehouses.isActive, true),
      ),
    )
    .get()
  if (!row) throw new DomainError(ErrorCode.WarehouseNotEligible, 'Cửa hàng chưa có kho bán hàng')
  return row.id
}

/**
 * R12: phạm vi hoá đơn người gọi được thấy; `'all'` chỉ dành cho Admin, không có `createdBy` là
 * mọi người bán của cửa hàng (API token).
 */
export type InvoiceScope = { storeId: string; createdBy?: string } | 'all'

/** R12, R14: Admin và API token xem được hoá đơn của mọi người bán; nhân viên chỉ của mình. */
export const seesAllSellers = ({ role, apiTokenId }: Actor) => role === 'ADMIN' || apiTokenId !== undefined

/** Hoá đơn bán trong phạm vi được thấy; `undefined` nếu không thấy. */
export async function readInvoice(
  db: Database,
  id: string,
  scope: InvoiceScope,
): Promise<Invoice | undefined> {
  const row = await db
    .select()
    .from(invoices)
    .where(
      and(
        eq(invoices.id, id),
        eq(invoices.type, 'SALE'),
        scope === 'all'
          ? undefined
          : and(
              eq(invoices.storeId, scope.storeId),
              scope.createdBy === undefined ? undefined : eq(invoices.createdBy, scope.createdBy),
            ),
      ),
    )
    .get()
  if (!row) return undefined
  const items = await db
    .select({
      productId: invoiceItems.productId,
      productCode: products.code,
      productName: products.name,
      unit: products.unit,
      quantity: invoiceItems.quantity,
      unitPrice: invoiceItems.unitPrice,
      discount: invoiceItems.discount,
      lineTotal: invoiceItems.lineTotal,
    })
    .from(invoiceItems)
    .innerJoin(products, eq(products.id, invoiceItems.productId))
    .where(eq(invoiceItems.invoiceId, id))
    // rowid = thứ tự dòng người dùng nhập.
    .orderBy(sql`invoice_items.rowid`)
  return {
    id: row.id,
    invoiceNo: row.invoiceNo,
    status: row.status,
    warehouseId: row.warehouseId,
    customerId: row.customerId,
    subtotal: row.subtotal,
    discount: row.discount,
    total: row.total,
    paidCash: row.paidCash,
    paidTransfer: row.paidTransfer,
    debtAmount: row.debtAmount,
    soldAt: row.soldAt,
    createdAt: row.createdAt,
    createdBy: row.createdBy,
    items,
  }
}
