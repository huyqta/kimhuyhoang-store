import type { DebtLedger, DebtLedgerQuery } from '@kimhuyhoang/shared'
import { count, eq } from 'drizzle-orm'
import { runBatch } from '../../db/batch'
import { debtLedgerRows } from '../../db/queries/debt-ledger'
import { customerDebtLedger, customers } from '../../db/schema/customers'
import { customerNotFound } from '../customers'
import type { ServiceDeps } from '../deps'

/** F8: sổ công nợ của một khách, gồm bút toán ở mọi cửa hàng (R11). */
export async function getDebtLedger(
  { db }: ServiceDeps,
  customerId: string,
  { page, pageSize }: DebtLedgerQuery,
): Promise<DebtLedger> {
  const [found, counted, items] = await runBatch(db, [
    db.select({ id: customers.id }).from(customers).where(eq(customers.id, customerId)),
    db
      .select({ total: count() })
      .from(customerDebtLedger)
      .where(eq(customerDebtLedger.customerId, customerId)),
    debtLedgerRows(db, customerId, pageSize, (page - 1) * pageSize),
  ])
  if (found.length === 0) throw customerNotFound()
  return { items, total: counted[0]?.total ?? 0, page, pageSize }
}
