import type { InvoiceList, InvoiceListQuery } from '@kimhuyhoang/shared'
import { count, sql } from 'drizzle-orm'
import { runBatch } from '../../db/batch'
import { invoiceListClauses, invoiceReturnColumns } from '../../db/queries/invoice-list'
import { invoices } from '../../db/schema/sales'
import type { Actor, ServiceDeps } from '../deps'
import { workingStore } from '../inventory-docs'
import { seesAllSellers } from './read'

/**
 * F6: một trang lịch sử bán hàng của cửa hàng đang làm việc, kèm tổng số dòng khớp bộ lọc.
 * R12: User chỉ thấy hoá đơn của mình, dù gửi `createdBy` nào; API token (R14) thấy cả cửa hàng.
 */
export async function listInvoices(
  { db }: ServiceDeps,
  actor: Actor,
  { page, pageSize, ...query }: InvoiceListQuery,
): Promise<InvoiceList> {
  const { where, orderBy } = invoiceListClauses({
    ...query,
    storeId: workingStore(actor),
    createdBy: seesAllSellers(actor) ? query.createdBy : actor.userId,
  })
  const [counted, items] = await runBatch(db, [
    db.select({ total: count() }).from(invoices).where(where),
    db
      .select({
        id: invoices.id,
        invoiceNo: invoices.invoiceNo,
        status: invoices.status,
        soldAt: invoices.soldAt,
        total: invoices.total,
        debtAmount: invoices.debtAmount,
        ...invoiceReturnColumns,
        // Subquery thay cho join để dòng bị OFFSET bỏ qua không phải tra thêm bảng khác.
        // Cột của bảng ngoài phải ghi đủ tên bảng: drizzle bỏ tiền tố trong subquery.
        customerName: sql<string | null>`(SELECT name FROM customers WHERE id = invoices.customer_id)`,
        sellerName: sql<string>`(SELECT full_name FROM users WHERE id = invoices.created_by)`,
      })
      .from(invoices)
      .where(where)
      .orderBy(...orderBy)
      .limit(pageSize)
      .offset((page - 1) * pageSize),
  ])
  return { items, total: counted[0]?.total ?? 0, page, pageSize }
}
