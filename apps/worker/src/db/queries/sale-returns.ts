import { and, eq, sql } from 'drizzle-orm'
import { products } from '../schema/catalog'
import { invoiceItems, invoices } from '../schema/sales'
import type { Database } from '../client'
import { remainingDebt } from './open-invoices'

/**
 * Số tiền còn trừ được vào nợ của một hoá đơn: phần còn nợ của nó, nhưng không quá dư nợ hiện tại
 * của khách (nợ có thể đã được điều chỉnh giảm). Khách lẻ là 0.
 */
export const debtReducible = (invoiceId: string, excludeReturnId?: string) => sql<number>`
  COALESCE((
    SELECT MAX(0, MIN(${remainingDebt(excludeReturnId)}, c.debt_balance))
    FROM invoices AS i JOIN customers AS c ON c.id = i.customer_id
    WHERE i.id = ${invoiceId}
  ), 0)`

/** Dòng hàng đã bán kèm số đã trả, các phiếu trả, và phần còn trừ được vào nợ. */
export function returnStateQueries(db: Database, invoiceId: string) {
  return [
    db
      .select({
        productId: invoiceItems.productId,
        productCode: products.code,
        productName: products.name,
        unit: products.unit,
        quantity: invoiceItems.quantity,
        unitPrice: invoiceItems.unitPrice,
        lineTotal: invoiceItems.lineTotal,
        // Cột của bảng ngoài phải ghi đủ tên bảng: drizzle bỏ tiền tố trong subquery.
        returnedQuantity: sql<number>`COALESCE((
          SELECT SUM(ri.quantity) FROM invoices AS r
          JOIN invoice_items AS ri ON ri.invoice_id = r.id
          WHERE r.original_invoice_id = ${invoiceId} AND r.status = 'DONE'
            AND ri.product_id = invoice_items.product_id
        ), 0)`,
      })
      .from(invoiceItems)
      .innerJoin(products, eq(products.id, invoiceItems.productId))
      .where(eq(invoiceItems.invoiceId, invoiceId))
      .orderBy(sql`invoice_items.rowid`),
    db
      .select({
        id: invoices.id,
        docNo: invoices.invoiceNo,
        subtotal: invoices.subtotal,
        total: invoices.total,
        debtAmount: invoices.debtAmount,
        paidCash: invoices.paidCash,
        paidTransfer: invoices.paidTransfer,
        createdAt: invoices.createdAt,
      })
      .from(invoices)
      .where(and(eq(invoices.originalInvoiceId, invoiceId), eq(invoices.status, 'DONE')))
      .orderBy(invoices.createdAt, sql`invoices.rowid`),
    db
      .select({ debtReducible: debtReducible(invoiceId) })
      .from(invoices)
      .where(eq(invoices.id, invoiceId)),
  ] as const
}
