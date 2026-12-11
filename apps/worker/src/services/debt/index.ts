import { DomainError, ErrorCode } from '@kimhuyhoang/shared'
import { eq, sql } from 'drizzle-orm'
import type { Statements } from '../../db/batch'
import type { Database } from '../../db/client'
import { customerDebtLedger, customers } from '../../db/schema/customers'

export { getDebtLedger } from './ledger'
export { getTotalReceivable } from './receivable'

export interface DebtEntryInput {
  customerId: string
  /** Cửa hàng phát sinh bút toán; nợ vẫn gắn với khách, không gắn với cửa hàng (R11). */
  storeId: string
  /** Tiền VNĐ. */
  amount: number
  /** Hoá đơn, phiếu thu hoặc phiếu điều chỉnh gây ra bút toán. */
  refId: string
  createdBy: string
  now: number
  newId: () => string
}

/** Chứng từ gốc; huỷ chứng từ thì bút toán đảo giữ nguyên loại này (R5). */
export type DebtDocumentInput = DebtEntryInput & { refType: 'INVOICE' | 'PAYMENT' }

/** Ghi nợ: tăng dư nợ thêm `amount` (> 0). Bán thiếu tiền, hoặc đảo một phiếu thu bị huỷ. */
export function buildDebit(db: Database, input: DebtDocumentInput): Statements {
  assertPositive(input.amount)
  return buildEntry(db, input)
}

/** Thu nợ: giảm dư nợ đi `amount` (> 0). Phiếu thu, trả hàng, hoặc đảo một hoá đơn bị huỷ. */
export function buildCredit(db: Database, input: DebtDocumentInput): Statements {
  assertPositive(input.amount)
  return buildEntry(db, { ...input, amount: -input.amount })
}

/** Điều chỉnh công nợ: `amount` dương tăng nợ, âm giảm nợ. Quyền và lý do do service gọi kiểm tra. */
export function buildAdjustment(db: Database, input: DebtEntryInput): Statements {
  if (!Number.isSafeInteger(input.amount) || input.amount === 0) {
    throw invalid('Số tiền điều chỉnh phải là số nguyên khác 0')
  }
  return buildEntry(db, { ...input, refType: 'ADJUSTMENT' })
}

/**
 * Cập nhật `customers.debt_balance` rồi thêm một dòng sổ công nợ (R11). Chỉ dựng câu lệnh;
 * service cấp cao nhất đưa vào batch của chứng từ (R2). Dư nợ sau đọc bằng SQL ngay sau lệnh
 * cập nhật nên đúng cả khi hai request chạy gần nhau (R4). Khách không tồn tại thì cả batch được
 * hoàn tác với lỗi `NOT NULL constraint failed: customer_debt_ledger.balance_after` (không phải
 * lỗi khoá ngoại); service gọi muốn báo lỗi thân thiện thì map chuỗi này trong `runBatch`.
 */
function buildEntry(
  db: Database,
  input: DebtEntryInput & { refType: typeof customerDebtLedger.$inferInsert.refType },
): Statements {
  const { customerId, storeId, amount, refType, refId, createdBy, now, newId } = input
  return [
    db
      .update(customers)
      .set({ debtBalance: sql`${customers.debtBalance} + ${amount}` })
      .where(eq(customers.id, customerId)),
    db.insert(customerDebtLedger).values({
      id: newId(),
      customerId,
      storeId,
      amount,
      balanceAfter: sql`(SELECT ${customers.debtBalance} FROM ${customers}
        WHERE ${customers.id} = ${customerId})`,
      refType,
      refId,
      createdBy,
      createdAt: now,
    }),
  ]
}

// R9: tiền là số nguyên; chiều tăng/giảm do tên hàm quyết định nên số truyền vào phải dương.
function assertPositive(amount: number): void {
  if (!Number.isSafeInteger(amount) || amount <= 0) {
    throw invalid('Số tiền công nợ phải là số nguyên lớn hơn 0')
  }
}

const invalid = (message: string) => new DomainError(ErrorCode.ValidationError, message)
