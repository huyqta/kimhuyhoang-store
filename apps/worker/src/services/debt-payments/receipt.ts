import type { DebtPayment, DebtPaymentReceipt } from '@kimhuyhoang/shared'
import { and, eq, lt } from 'drizzle-orm'
import type { Database } from '../../db/client'
import { customerDebtLedger, customers, debtPayments } from '../../db/schema/customers'
import { stores } from '../../db/schema/stores'
import { users } from '../../db/schema/users'
import type { Actor, ServiceDeps } from '../deps'
import { workingStore } from '../inventory-docs'
import { toStore } from '../stores'
import { type PaymentScope, paymentNotFound, readDebtPayment } from './read'

/** F8: dữ liệu in một phiếu thu. R12: User chỉ in được phiếu của mình ở cửa hàng đang làm việc. */
export async function getDebtPaymentReceipt(
  { db }: ServiceDeps,
  actor: Actor,
  id: string,
): Promise<DebtPaymentReceipt> {
  const scope: PaymentScope =
    actor.role === 'ADMIN' ? 'all' : { storeId: workingStore(actor), createdBy: actor.userId }
  const payment = await readDebtPayment(db, id, scope)
  if (!payment) throw paymentNotFound()
  const header = await readHeader(db, id)
  const debt = await debtAround(db, payment)
  if (!header || !debt) throw paymentNotFound()
  const { name, address, phone } = toStore(header.store)
  return {
    ...payment,
    store: { name, address, phone },
    collectorName: header.collectorName,
    customer: header.customer,
    debt,
  }
}

const readHeader = (db: Database, id: string) =>
  db
    .select({
      store: stores,
      collectorName: users.fullName,
      customer: { code: customers.code, name: customers.name, phone: customers.phone },
    })
    .from(debtPayments)
    .innerJoin(stores, eq(stores.id, debtPayments.storeId))
    .innerJoin(users, eq(users.id, debtPayments.createdBy))
    .innerJoin(customers, eq(customers.id, debtPayments.customerId))
    .where(eq(debtPayments.id, id))
    .get()

/** R11: nợ cũ, nợ mới lấy từ bút toán của chính phiếu, nên in lại vẫn ra đúng số lúc lập. */
async function debtAround(db: Database, { id, customerId, createdAt }: DebtPayment) {
  const own = await db
    .select({ amount: customerDebtLedger.amount, after: customerDebtLedger.balanceAfter })
    .from(customerDebtLedger)
    .where(
      and(
        eq(customerDebtLedger.customerId, customerId),
        eq(customerDebtLedger.createdAt, createdAt),
        eq(customerDebtLedger.refType, 'PAYMENT'),
        eq(customerDebtLedger.refId, id),
        // Bút toán đảo khi huỷ phiếu là số dương.
        lt(customerDebtLedger.amount, 0),
      ),
    )
    .get()
  return own && { before: own.after - own.amount, after: own.after }
}
