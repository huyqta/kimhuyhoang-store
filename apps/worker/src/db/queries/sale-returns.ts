import { eq, sql } from 'drizzle-orm'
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

/** Cột của một phiếu trả đúng như response `SaleReturn`. */
export const saleReturnColumns = {
  id: invoices.id,
  docNo: invoices.invoiceNo,
  status: invoices.status,
  total: invoices.total,
  debtAmount: invoices.debtAmount,
  paidCash: invoices.paidCash,
  paidTransfer: invoices.paidTransfer,
  createdAt: invoices.createdAt,
}

/** Tổng một cột dòng hàng đã trả của hàng đang xét, chỉ tính phiếu còn hiệu lực. */
const returnedOfLine = (invoiceId: string, column: 'quantity' | 'line_total') =>
  // Cột của bảng ngoài phải ghi đủ tên bảng: drizzle bỏ tiền tố trong subquery.
  sql<number>`COALESCE((
    SELECT SUM(ri.${sql.identifier(column)}) FROM invoices AS r
    JOIN invoice_items AS ri ON ri.invoice_id = r.id
    WHERE r.original_invoice_id = ${invoiceId} AND r.status = 'DONE'
      AND ri.product_id = invoice_items.product_id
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
        returnedQuantity: returnedOfLine(invoiceId, 'quantity'),
        returnedAmount: returnedOfLine(invoiceId, 'line_total'),
      })
      .from(invoiceItems)
      .innerJoin(products, eq(products.id, invoiceItems.productId))
      .where(eq(invoiceItems.invoiceId, invoiceId))
      .orderBy(sql`invoice_items.rowid`),
    db
      .select({ ...saleReturnColumns, subtotal: invoices.subtotal })
      .from(invoices)
      .where(eq(invoices.originalInvoiceId, invoiceId))
      .orderBy(invoices.createdAt, sql`invoices.rowid`),
    db
      .select({ debtReducible: debtReducible(invoiceId) })
      .from(invoices)
      .where(eq(invoices.id, invoiceId)),
  ] as const
}
