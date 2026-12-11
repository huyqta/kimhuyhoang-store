import { type CancelDocInput, type CancelledDoc, DomainError, ErrorCode } from '@kimhuyhoang/shared'
import { and, eq, sql } from 'drizzle-orm'
import { runBatch, type Statements } from '../../db/batch'
import { stockMovements } from '../../db/schema/inventory'
import { invoices } from '../../db/schema/sales'
import { buildAuditLog } from '../audit'
import { buildCredit, buildDebit } from '../debt'
import type { Actor, ServiceDeps } from '../deps'
import { workingStore } from '../inventory-docs'
import { buildStockMovements } from '../stock'

/** Huỷ hoá đơn bán thì trừ lại phần đã ghi nợ; huỷ phiếu trả thì ghi nợ lại phần đã trừ. */
const KINDS = {
  SALE: { name: 'hoá đơn', action: 'invoice.cancel', reverseDebt: buildCredit },
  RETURN: { name: 'phiếu trả', action: 'sale-return.cancel', reverseDebt: buildDebit },
} as const

/**
 * R5: Admin huỷ hoá đơn bán hoặc phiếu trả của cửa hàng đang làm việc. Một batch (R2): DONE →
 * CANCELLED (trigger chỉ cho đúng bước này, huỷ lần hai bị huỷ cả batch) → audit kèm lý do → bút
 * toán đảo sổ kho (R1) → đảo phần công nợ (R11). Chứng từ và dòng sổ đã lưu không đổi nên đọc trước
 * batch là đúng. Đảo làm tồn âm thì trigger chặn (R3).
 */
async function cancelDocument(
  type: keyof typeof KINDS,
  deps: ServiceDeps,
  actor: Actor,
  id: string,
  input: CancelDocInput,
): Promise<CancelledDoc> {
  const { name, action, reverseDebt } = KINDS[type]
  if (actor.role !== 'ADMIN') {
    throw new DomainError(ErrorCode.Forbidden, `Chỉ Admin được huỷ ${name}`)
  }
  const storeId = workingStore(actor)
  const { db, newId } = deps
  const invoice = await db
    .select({
      invoiceNo: invoices.invoiceNo,
      status: invoices.status,
      customerId: invoices.customerId,
      debtAmount: invoices.debtAmount,
    })
    .from(invoices)
    .where(and(eq(invoices.id, id), eq(invoices.storeId, storeId), eq(invoices.type, type)))
    .get()
  if (!invoice) throw new DomainError(ErrorCode.NotFound, `Không tìm thấy ${name}`)
  if (invoice.status === 'CANCELLED') {
    throw new DomainError(ErrorCode.DocumentCompleted, `Không huỷ được: ${name} đã huỷ trước đó`)
  }

  const moved = await db
    .select({
      productId: stockMovements.productId,
      warehouseId: stockMovements.warehouseId,
      quantityChange: stockMovements.quantityChange,
    })
    .from(stockMovements)
    .where(and(eq(stockMovements.refType, 'INVOICE'), eq(stockMovements.refId, id)))
    .orderBy(sql`stock_movements.rowid DESC`)
  if (moved.length === 0) {
    throw new DomainError(ErrorCode.InternalError, `Không có dòng sổ kho của ${name}`)
  }
  const now = deps.now()
  const { customerId, debtAmount } = invoice

  // Cố ý không lọc `status = 'DONE'`: để trigger R5 huỷ cả batch khi hai request cùng huỷ (R4).
  const statements: Statements = [
    db
      .update(invoices)
      .set({ status: 'CANCELLED', cancelledBy: actor.userId, cancelledAt: now })
      .where(eq(invoices.id, id)),
    buildAuditLog(deps, actor, {
      action,
      entity: 'invoice',
      entityId: id,
      reason: input.reason,
      payload: { invoiceNo: invoice.invoiceNo },
    }),
    ...buildStockMovements(db, {
      lines: moved.map((line) => ({ ...line, quantityChange: -line.quantityChange })),
      refType: 'INVOICE',
      refId: id,
      createdBy: actor.userId,
      now,
      newId,
    }),
    ...(customerId !== null && debtAmount > 0
      ? reverseDebt(db, {
          customerId,
          storeId,
          amount: debtAmount,
          refType: 'INVOICE',
          refId: id,
          createdBy: actor.userId,
          now,
          newId,
        })
      : []),
  ]
  await runBatch(db, statements)
  return { id, docNo: invoice.invoiceNo, status: 'CANCELLED', cancelledAt: now }
}

export const cancelInvoice = (deps: ServiceDeps, actor: Actor, id: string, input: CancelDocInput) =>
  cancelDocument('SALE', deps, actor, id, input)

export const cancelSaleReturn = (deps: ServiceDeps, actor: Actor, id: string, input: CancelDocInput) =>
  cancelDocument('RETURN', deps, actor, id, input)
