import { type CustomerOpenDebt, DEBT_PAYMENT_MAX_INVOICES } from '@kimhuyhoang/shared'
import { eq, sql } from 'drizzle-orm'
import { openInvoices } from '../../db/queries/open-invoices'
import { customers } from '../../db/schema/customers'
import { customerNotFound } from '../customers'
import type { ServiceDeps } from '../deps'

/** F8: dư nợ và các hoá đơn còn nợ (cũ nhất trước). Nợ dùng chung mọi cửa hàng (R11). */
export async function getCustomerOpenDebt(
  { db }: ServiceDeps,
  customerId: string,
): Promise<CustomerOpenDebt> {
  const customer = await db
    .select({ debtBalance: customers.debtBalance })
    .from(customers)
    .where(eq(customers.id, customerId))
    .get()
  if (!customer) throw customerNotFound()
  const rows = await db.all<CustomerOpenDebt['invoices'][number]>(sql`
    SELECT o.id, o.invoice_no AS invoiceNo, s.name AS storeName, o.sold_at AS soldAt,
      o.debt_amount AS debtAmount, o.remaining
    FROM (${openInvoices(customerId)}) AS o
    JOIN stores AS s ON s.id = o.store_id
    ORDER BY o.sold_at, o.created_at, o.id
    LIMIT ${DEBT_PAYMENT_MAX_INVOICES}`)
  return { debtBalance: customer.debtBalance, invoices: rows }
}
