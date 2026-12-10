import { type CreateDebtPaymentInput, type DebtPayment, DomainError, ErrorCode } from '@kimhuyhoang/shared'
import { sql } from 'drizzle-orm'
import { FOREIGN_KEY_FAILED, runBatchOnce, type Statements } from '../../db/batch'
import { openInvoices } from '../../db/queries/open-invoices'
import { customers, debtPayments } from '../../db/schema/customers'
import { debtPaymentAllocations } from '../../db/schema/sales'
import { customerNotFound } from '../customers'
import { buildCredit } from '../debt'
import type { Actor, ServiceDeps } from '../deps'
import { buildDocNumber } from '../doc-numbers'
import { workingStore } from '../inventory-docs'
import { paymentNotFound, readDebtPayment } from './read'

/**
 * F8: lập phiếu thu nợ trong một batch (R2): số phiếu (R8) → phiếu → phân bổ vào hoá đơn → sổ công
 * nợ (R11). Thu vượt dư nợ hoặc vượt hoá đơn đã chọn bị chặn bằng SQL trong batch (R4). Gửi lại
 * cùng ID trả phiếu đã lưu (R13). Cửa hàng thu là cửa hàng đang làm việc (R12).
 */
export async function createDebtPayment(
  deps: ServiceDeps,
  actor: Actor,
  input: CreateDebtPaymentInput,
): Promise<{ payment: DebtPayment; replayed: boolean }> {
  const { db, newId } = deps
  const { id, customerId, amount, method, note, invoiceIds } = input
  const storeId = workingStore(actor)
  const read = () => readDebtPayment(db, id, { storeId, createdBy: actor.userId })
  // R13: đọc trước để lần gửi lại không bị các kiểm tra số dư báo lỗi.
  const existing = await read()
  if (existing) return { payment: existing, replayed: true }

  const now = deps.now()
  const { increment, docNo } = buildDocNumber(db, storeId, 'PT')
  const statements: Statements = [
    increment,
    db.insert(debtPayments).values({
      id,
      docNo,
      customerId,
      storeId,
      amount,
      method,
      note: note || null,
      status: 'DONE',
      createdBy: actor.userId,
      createdAt: now,
    }),
    buildAllocations(deps, input),
    ...buildCredit(db, {
      customerId,
      storeId,
      amount,
      refType: 'PAYMENT',
      refId: id,
      createdBy: actor.userId,
      now,
      newId,
    }),
    // SQLite không cho `RAISE` ngoài trigger: điều kiện sai thì cố ý ghi NULL vào cột `NOT NULL` để
    // huỷ cả batch. Đứng sau câu thu nợ nên thấy dư nợ mới (R4).
    db
      .update(customers)
      .set({ debtBalance: sql`NULL` })
      .where(sql`${customers.id} = ${customerId} AND ${customers.debtBalance} < 0`),
    // Chọn hoá đơn cụ thể thì toàn bộ số tiền phải nằm trong các hoá đơn đó.
    ...(invoiceIds
      ? [
          db
            .update(customers)
            .set({ name: sql`NULL` })
            .where(
              sql`${customers.id} = ${customerId} AND ${amount} >
                (SELECT COALESCE(SUM(amount), 0) FROM ${debtPaymentAllocations} WHERE payment_id = ${id})`,
            ),
        ]
      : []),
  ]

  const result = await runBatchOnce(db, statements, {
    idTable: debtPayments,
    load: read,
    constraints: CONSTRAINT_ERRORS,
  })
  if (result.replayed) return { payment: result.existing, replayed: true }
  const payment = await read()
  if (!payment) throw paymentNotFound()
  return { payment, replayed: false }
}

const exceeded = (message: string) => () => new DomainError(ErrorCode.DebtPaymentExceeded, message)

const CONSTRAINT_ERRORS = {
  // Hai chuỗi dưới do câu lệnh chặn trong batch cố ý gây ra.
  'NOT NULL constraint failed: customers.debt_balance': exceeded('Số tiền thu vượt dư nợ của khách'),
  'NOT NULL constraint failed: customers.name': exceeded('Số tiền thu vượt phần còn nợ của hoá đơn đã chọn'),
  // Cửa hàng và người lập lấy từ phiên, nên khoá ngoại còn lại là khách.
  [FOREIGN_KEY_FAILED]: customerNotFound,
}

/** Rải số tiền vào các hoá đơn còn nợ, cũ nhất trước; phần còn nợ tính ngay trong batch (R4). */
function buildAllocations(
  { db }: ServiceDeps,
  { id, customerId, amount, invoiceIds }: CreateDebtPaymentInput,
) {
  // `insert().select(sql)` ghi theo thứ tự cột khai báo trong schema.
  return db.insert(debtPaymentAllocations).select(
    sql`SELECT ${id}, id, MIN(remaining, ${amount} - paid_before)
      FROM (
        SELECT id, remaining,
          SUM(remaining) OVER (ORDER BY sold_at, created_at, id) - remaining AS paid_before
        FROM (${openInvoices(customerId, invoiceIds)})
      )
      WHERE paid_before < ${amount}`,
  )
}
