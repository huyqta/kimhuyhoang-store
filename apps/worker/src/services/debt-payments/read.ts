import { type DebtPayment, DomainError, ErrorCode } from '@kimhuyhoang/shared'
import { and, eq } from 'drizzle-orm'
import type { Database } from '../../db/client'
import { debtPayments } from '../../db/schema/customers'
import { debtPaymentAllocations, invoices } from '../../db/schema/sales'

/** R12: phạm vi phiếu thu người gọi được thấy; `'all'` chỉ dành cho Admin. */
export type PaymentScope = { storeId: string; createdBy: string } | 'all'

export const paymentNotFound = () => new DomainError(ErrorCode.NotFound, 'Không tìm thấy phiếu thu')

/** Phiếu thu trong phạm vi được thấy; `undefined` nếu không thấy. */
export async function readDebtPayment(
  db: Database,
  id: string,
  scope: PaymentScope,
): Promise<DebtPayment | undefined> {
  const row = await db
    .select()
    .from(debtPayments)
    .where(
      and(
        eq(debtPayments.id, id),
        scope === 'all'
          ? undefined
          : and(eq(debtPayments.storeId, scope.storeId), eq(debtPayments.createdBy, scope.createdBy)),
      ),
    )
    .get()
  if (!row) return undefined
  const allocations = await db
    .select({
      invoiceId: debtPaymentAllocations.invoiceId,
      invoiceNo: invoices.invoiceNo,
      amount: debtPaymentAllocations.amount,
    })
    .from(debtPaymentAllocations)
    .innerJoin(invoices, eq(invoices.id, debtPaymentAllocations.invoiceId))
    .where(eq(debtPaymentAllocations.paymentId, id))
    .orderBy(invoices.soldAt, invoices.createdAt, invoices.id)
  return {
    id: row.id,
    docNo: row.docNo,
    status: row.status,
    customerId: row.customerId,
    amount: row.amount,
    method: row.method,
    note: row.note ?? '',
    createdAt: row.createdAt,
    createdBy: row.createdBy,
    allocations,
  }
}
