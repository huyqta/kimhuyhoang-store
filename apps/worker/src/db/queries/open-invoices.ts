import { sql } from 'drizzle-orm'

/**
 * F8: hoá đơn còn nợ của một khách, ở mọi cửa hàng (R11). `remaining` = phần ghi nợ trừ tiền đã thu
 * bằng các phiếu chưa huỷ. `invoiceIds` giới hạn trong các hoá đơn được chọn.
 */
export function openInvoices(customerId: string, invoiceIds?: string[]) {
  const chosen = invoiceIds
    ? sql`AND i.id IN (SELECT value FROM json_each(${JSON.stringify(invoiceIds)}))`
    : sql``
  // `debt_amount > 0` viết thẳng để SQLite dùng được index một phần `invoices_debt_by_customer`.
  return sql`
    SELECT * FROM (
      SELECT i.id, i.invoice_no, i.store_id, i.sold_at, i.created_at, i.debt_amount,
        i.debt_amount - COALESCE((
          SELECT SUM(a.amount) FROM debt_payment_allocations AS a
          JOIN debt_payments AS p ON p.id = a.payment_id
          WHERE a.invoice_id = i.id AND p.status = 'DONE'
        ), 0) AS remaining
      FROM invoices AS i
      WHERE i.customer_id = ${customerId} AND i.debt_amount > 0
        AND i.type = 'SALE' AND i.status = 'DONE' ${chosen}
    ) WHERE remaining > 0`
}
