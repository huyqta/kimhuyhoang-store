import type { DebtEntryKind } from '@kimhuyhoang/shared'
import { desc, eq, sql } from 'drizzle-orm'
import { apiTokens } from '../schema/api-tokens'
import { customerDebtLedger, debtAdjustments, debtPayments } from '../schema/customers'
import { invoices } from '../schema/sales'
import { stores } from '../schema/stores'
import { users } from '../schema/users'
import type { Database } from '../client'

// Chiều của số tiền cho biết là bút toán gốc hay bút toán đảo khi huỷ (R5).
const kind = sql<DebtEntryKind>`CASE
  WHEN ${customerDebtLedger.refType} = 'ADJUSTMENT' THEN 'ADJUSTMENT'
  WHEN ${customerDebtLedger.refType} = 'PAYMENT' THEN
    iif(${customerDebtLedger.amount} < 0, 'PAYMENT', 'PAYMENT_CANCEL')
  WHEN ${invoices.type} = 'RETURN' THEN iif(${customerDebtLedger.amount} < 0, 'RETURN', 'RETURN_CANCEL')
  ELSE iif(${customerDebtLedger.amount} > 0, 'SALE', 'SALE_CANCEL')
END`

/**
 * Một trang sổ công nợ, mới nhất trước, chạy trên index `(customer_id, created_at)`. Bút toán cùng
 * thời điểm xếp theo `rowid`, tức thứ tự ghi, để cột dư nợ sau đọc liền mạch.
 */
export function debtLedgerRows(db: Database, customerId: string, limit: number, offset: number) {
  return (
    db
      .select({
        id: customerDebtLedger.id,
        createdAt: customerDebtLedger.createdAt,
        kind: kind.as('kind'),
        docNo: sql<string | null>`COALESCE(${invoices.invoiceNo}, ${debtPayments.docNo})`.as('entry_doc_no'),
        reason: debtAdjustments.reason,
        storeName: sql<string>`${stores.name}`.as('store_name'),
        createdByName: users.fullName,
        apiTokenName: sql<string | null>`${apiTokens.name}`.as('api_token_name'),
        apiTokenCreatedAt: sql<number | null>`${apiTokens.createdAt}`.as('api_token_created_at'),
        amount: customerDebtLedger.amount,
        balanceAfter: customerDebtLedger.balanceAfter,
      })
      .from(customerDebtLedger)
      .innerJoin(stores, eq(stores.id, customerDebtLedger.storeId))
      .innerJoin(users, eq(users.id, customerDebtLedger.createdBy))
      .leftJoin(invoices, eq(invoices.id, customerDebtLedger.refId))
      .leftJoin(debtPayments, eq(debtPayments.id, customerDebtLedger.refId))
      .leftJoin(debtAdjustments, eq(debtAdjustments.id, customerDebtLedger.refId))
      // R14: chỉ hoá đơn và phiếu thu có thể do token tạo. Dòng huỷ do người huỷ tạo nên không gắn.
      .leftJoin(
        apiTokens,
        sql`${apiTokens.id} = COALESCE(${invoices.apiTokenId}, ${debtPayments.apiTokenId})
        AND ${kind} IN ('SALE', 'PAYMENT')`,
      )
      .where(eq(customerDebtLedger.customerId, customerId))
      .orderBy(desc(customerDebtLedger.createdAt), sql`customer_debt_ledger.rowid DESC`)
      .limit(limit)
      .offset(offset)
  )
}
