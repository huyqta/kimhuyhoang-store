import { and, asc, eq, gte, lt, sql, type SQL } from 'drizzle-orm'
import type { Database } from '../client'
import { customerDebtLedger } from '../schema/customers'
import { invoices } from '../schema/sales'
import { stores } from '../schema/stores'

export interface DebtMovementFilter {
  /** Unix ms, kỳ là `[start, end)`. */
  range: { start: number; end: number }
  storeId?: string | undefined
}

const amountWhere = (condition: SQL) =>
  sql<number>`coalesce(sum(CASE WHEN ${condition} THEN ${customerDebtLedger.amount} END), 0)`

// Hoá đơn bán và phiếu trả cùng ghi `ref_type = 'INVOICE'`, phân biệt bằng loại của chứng từ. Bút
// toán đảo giữ `ref_type` của chứng từ bị huỷ nên tự trừ vào đúng cột (R5).
const invoiceOf = (type: 'SALE' | 'RETURN') =>
  amountWhere(sql`${customerDebtLedger.refType} = 'INVOICE' AND ${invoices.type} = ${type}`)

/**
 * R11: biến động sổ công nợ trong kỳ của từng cửa hàng; số mang dấu của sổ. `CROSS JOIN` buộc SQLite
 * đi từ cửa hàng vào index `(store_id, created_at)`, kể cả khi xem mọi cửa hàng.
 */
export function debtMovementQuery(db: Database, { range, storeId }: DebtMovementFilter) {
  return db
    .select({
      storeId: stores.id,
      storeName: stores.name,
      sales: invoiceOf('SALE').as('sales_amount'),
      returns: invoiceOf('RETURN').as('return_amount'),
      payments: amountWhere(sql`${customerDebtLedger.refType} = 'PAYMENT'`).as('payment_amount'),
      adjustments: amountWhere(sql`${customerDebtLedger.refType} = 'ADJUSTMENT'`).as('adjustment_amount'),
    })
    .from(stores)
    .crossJoin(customerDebtLedger)
    .leftJoin(invoices, eq(invoices.id, customerDebtLedger.refId))
    .where(
      and(
        storeId ? eq(stores.id, storeId) : undefined,
        eq(customerDebtLedger.storeId, stores.id),
        gte(customerDebtLedger.createdAt, range.start),
        lt(customerDebtLedger.createdAt, range.end),
      ),
    )
    .groupBy(stores.id)
    .orderBy(asc(stores.name), asc(stores.id))
}
