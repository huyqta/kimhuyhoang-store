import type { InvoiceList, InvoiceQuery } from '@kimhuyhoang/shared'
import { count, eq } from 'drizzle-orm'
import { runBatch } from '../../db/batch'
import { invoiceListClauses } from '../../db/queries/invoice-list'
import { customers } from '../../db/schema/customers'
import { invoices } from '../../db/schema/sales'
import { users } from '../../db/schema/users'
import type { Actor, ServiceDeps } from '../deps'
import { workingStore } from '../inventory-docs'

/**
 * F6: lịch sử bán hàng của cửa hàng đang làm việc. R12: User chỉ thấy hoá đơn mình lập.
 * Câu đếm và câu lấy trang chạy trong một batch chỉ đọc (ADR 0008).
 */
export async function listInvoices(
  { db }: ServiceDeps,
  actor: Actor,
  { page, pageSize, ...filter }: InvoiceQuery,
): Promise<InvoiceList> {
  const { where, orderBy } = invoiceListClauses({
    ...filter,
    storeId: workingStore(actor),
    onlyBy: actor.role === 'ADMIN' ? undefined : actor.userId,
  })
  const [counted, items] = await runBatch(db, [
    db.select({ total: count() }).from(invoices).where(where),
    db
      .select({
        id: invoices.id,
        invoiceNo: invoices.invoiceNo,
        status: invoices.status,
        soldAt: invoices.soldAt,
        customerName: customers.name,
        sellerName: users.fullName,
        total: invoices.total,
        debtAmount: invoices.debtAmount,
      })
      .from(invoices)
      .innerJoin(users, eq(users.id, invoices.createdBy))
      .leftJoin(customers, eq(customers.id, invoices.customerId))
      .where(where)
      .orderBy(...orderBy)
      .limit(pageSize)
      .offset((page - 1) * pageSize),
  ])
  return { items, total: counted[0]?.total ?? 0, page, pageSize }
}
