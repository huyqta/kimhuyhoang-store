import { type SQL, sql } from 'drizzle-orm'

/**
 * Phần còn nợ của hoá đơn `i`: phần ghi nợ trừ tiền đã thu bằng các phiếu chưa huỷ, trừ phần đã bù
 * bằng hàng trả và phần đã điều chỉnh giảm. `excludeReturnId` bỏ qua phiếu trả đang được ghi trong
 * cùng batch.
 */
export const remainingDebt = (excludeReturnId = '') => sql`
  i.debt_amount - COALESCE((
    SELECT SUM(a.amount) FROM debt_payment_allocations AS a
    JOIN debt_payments AS p ON p.id = a.payment_id
    WHERE a.invoice_id = i.id AND p.status = 'DONE'
  ), 0) - COALESCE((
    SELECT SUM(r.debt_amount) FROM invoices AS r
    WHERE r.original_invoice_id = i.id AND r.status = 'DONE' AND r.id <> ${excludeReturnId}
  ), 0) - COALESCE((
    SELECT SUM(d.amount) FROM debt_adjustment_allocations AS d WHERE d.invoice_id = i.id
  ), 0)`

/** Hoá đơn còn nợ khớp `filter`, ở mọi cửa hàng (R11). */
function openInvoicesWhere(filter: SQL) {
  // `debt_amount > 0` viết thẳng để SQLite dùng được index một phần `invoices_debt_by_customer`.
  return sql`
    SELECT * FROM (
      SELECT i.id, i.invoice_no, i.customer_id, i.store_id, i.sold_at, i.created_at, i.debt_amount,
        ${remainingDebt()} AS remaining
      FROM invoices AS i
      WHERE ${filter} AND i.debt_amount > 0 AND i.type = 'SALE' AND i.status = 'DONE'
    ) WHERE remaining > 0`
}

const inList = (values: string[]) => sql`IN (SELECT value FROM json_each(${JSON.stringify(values)}))`

/** F8: hoá đơn còn nợ của một khách. `invoiceIds` giới hạn trong các hoá đơn được chọn. */
export function openInvoices(customerId: string, invoiceIds?: string[]) {
  const chosen = invoiceIds ? sql`AND i.id ${inList(invoiceIds)}` : sql``
  return openInvoicesWhere(sql`i.customer_id = ${customerId} ${chosen}`)
}

/**
 * Rải `amount` vào các hoá đơn còn nợ, cũ nhất trước; phần còn nợ tính ngay trong batch (R4). Trả
 * về các dòng (`ownerId`, hoá đơn, số tiền) của bảng phân bổ.
 */
export function oldestFirstAllocation(
  ownerId: string,
  customerId: string,
  amount: number | SQL,
  invoiceIds?: string[],
) {
  return sql`SELECT ${ownerId}, id, MIN(remaining, ${amount} - paid_before)
    FROM (
      SELECT id, remaining,
        SUM(remaining) OVER (ORDER BY sold_at, created_at, id) - remaining AS paid_before
      FROM (${openInvoices(customerId, invoiceIds)})
    )
    WHERE paid_before < ${amount}`
}

/**
 * Phần của `amount` còn phải trừ vào hoá đơn sau khi đã trừ hết nợ không gắn hoá đơn (dư nợ trừ
 * tổng còn nợ của các hoá đơn). Bằng 0 hoặc âm thì không đụng hoá đơn nào. Đứng trước câu đổi dư nợ.
 */
export function beyondUninvoicedDebt(customerId: string, amount: number) {
  return sql`(${amount} - MAX(0,
    (SELECT debt_balance FROM customers WHERE id = ${customerId})
    - (SELECT COALESCE(SUM(remaining), 0) FROM (${openInvoices(customerId)}))))`
}

/** F8: phần chưa trả và ngày bán cũ nhất của từng khách ở từng cửa hàng. */
export function openDebtByStore(customerIds: string[]) {
  return sql`
    SELECT o.customer_id AS customerId, o.store_id AS storeId, s.name AS storeName,
      SUM(o.remaining) AS remaining, MIN(o.sold_at) AS oldestSoldAt
    FROM (${openInvoicesWhere(sql`i.customer_id ${inList(customerIds)}`)}) AS o
    JOIN stores AS s ON s.id = o.store_id
    GROUP BY o.customer_id, o.store_id
    ORDER BY s.name, o.store_id`
}
