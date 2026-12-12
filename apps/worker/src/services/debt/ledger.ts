import type { DebtLedger, DebtLedgerQuery } from '@kimhuyhoang/shared'
import { count, eq } from 'drizzle-orm'
import { runBatch } from '../../db/batch'
import { debtLedgerRows } from '../../db/queries/debt-ledger'
import { customerDebtLedger, customers } from '../../db/schema/customers'
import { customerNotFound } from '../customers'
import type { Actor, ServiceDeps } from '../deps'

/** F8: sổ công nợ của một khách, gồm bút toán ở mọi cửa hàng (R11). R12: tên API token chỉ cho Admin. */
export async function getDebtLedger(
  { db }: ServiceDeps,
  actor: Actor,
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
  const isAdmin = actor.role === 'ADMIN'
  const entries = items.map(({ apiTokenName, apiTokenCreatedAt, ...item }) => ({
    ...item,
    apiToken:
      isAdmin && apiTokenName !== null && apiTokenCreatedAt !== null
        ? { name: apiTokenName, createdAt: apiTokenCreatedAt }
        : null,
  }))
  return { items: entries, total: counted[0]?.total ?? 0, page, pageSize }
}
