import {
  type CreateDebtAdjustmentInput,
  type DebtAdjustment,
  DomainError,
  ErrorCode,
} from '@kimhuyhoang/shared'
import { and, eq, sql } from 'drizzle-orm'
import { FOREIGN_KEY_FAILED, runBatchOnce, type Statements } from '../../db/batch'
import { beyondUninvoicedDebt, oldestFirstAllocation } from '../../db/queries/open-invoices'
import { customers, debtAdjustments } from '../../db/schema/customers'
import { debtAdjustmentAllocations } from '../../db/schema/sales'
import { buildAuditLog } from '../audit'
import { customerNotFound } from '../customers'
import { buildAdjustment } from '../debt'
import type { Actor, ServiceDeps } from '../deps'
import { workingStore } from '../inventory-docs'

/**
 * F8: lập phiếu điều chỉnh công nợ trong một batch (R2): phiếu → phân bổ phần giảm vào hoá đơn (sau
 * khi trừ hết nợ không gắn hoá đơn, cũ nhất trước) → sổ công nợ (R11) → audit. Giảm vượt dư nợ bị
 * chặn bằng SQL trong batch (R4). Gửi lại cùng ID trả phiếu đã lưu (R13). Chỉ Admin; cửa hàng là cửa
 * hàng đang làm việc (R12).
 */
export async function createDebtAdjustment(
  deps: ServiceDeps,
  actor: Actor,
  { id, customerId, direction, amount, reason }: CreateDebtAdjustmentInput,
): Promise<{ adjustment: DebtAdjustment; replayed: boolean }> {
  // Kiểm tra cả ở đây: tích hợp ngoài gọi thẳng service (R14).
  if (actor.role !== 'ADMIN') {
    throw new DomainError(ErrorCode.Forbidden, 'Chỉ Admin được điều chỉnh công nợ')
  }
  const { db, newId } = deps
  const storeId = workingStore(actor)
  const read = () => readAdjustment(deps, id, storeId)
  // R13: đọc trước để lần gửi lại không bị kiểm tra số dư báo lỗi.
  const existing = await read()
  if (existing) return { adjustment: existing, replayed: true }

  const now = deps.now()
  const decrease = direction === 'DECREASE'
  const adjustment = { id, customerId, amount: decrease ? -amount : amount, reason, createdAt: now }
  const statements: Statements = [
    db.insert(debtAdjustments).values({ ...adjustment, storeId, createdBy: actor.userId }),
    ...(decrease
      ? [
          db
            .insert(debtAdjustmentAllocations)
            .select(oldestFirstAllocation(id, customerId, beyondUninvoicedDebt(customerId, amount))),
        ]
      : []),
    ...buildAdjustment(db, {
      customerId,
      storeId,
      amount: adjustment.amount,
      refId: id,
      createdBy: actor.userId,
      now,
      newId,
    }),
    // Điều kiện sai thì cố ý ghi NULL vào cột `NOT NULL` để huỷ cả batch. Đứng sau câu ghi sổ nên
    // thấy dư nợ mới (R4).
    db
      .update(customers)
      .set({ debtBalance: sql`NULL` })
      .where(sql`${customers.id} = ${customerId} AND ${customers.debtBalance} < 0`),
    buildAuditLog(deps, actor, {
      action: 'debt.adjust',
      entity: 'debt_adjustment',
      entityId: id,
      reason,
      payload: { customerId, amount: adjustment.amount },
    }),
  ]

  const result = await runBatchOnce(db, statements, {
    idTable: debtAdjustments,
    load: read,
    constraints: CONSTRAINT_ERRORS,
  })
  if (result.replayed) return { adjustment: result.existing, replayed: true }
  return { adjustment, replayed: false }
}

const CONSTRAINT_ERRORS = {
  'NOT NULL constraint failed: customers.debt_balance': () =>
    new DomainError(ErrorCode.DebtAdjustmentExceeded, 'Số tiền giảm vượt dư nợ của khách'),
  // Cửa hàng và người lập lấy từ phiên, nên khoá ngoại còn lại là khách.
  [FOREIGN_KEY_FAILED]: customerNotFound,
}

/** R12: chỉ thấy phiếu của cửa hàng đang làm việc. */
function readAdjustment({ db }: ServiceDeps, id: string, storeId: string) {
  return db
    .select({
      id: debtAdjustments.id,
      customerId: debtAdjustments.customerId,
      amount: debtAdjustments.amount,
      reason: debtAdjustments.reason,
      createdAt: debtAdjustments.createdAt,
    })
    .from(debtAdjustments)
    .where(and(eq(debtAdjustments.id, id), eq(debtAdjustments.storeId, storeId)))
    .get()
}
