import { type CancelDocInput, type CancelledDoc, DomainError, ErrorCode } from '@kimhuyhoang/shared'
import { and, eq, sql } from 'drizzle-orm'
import { runBatch, type Statements } from '../../db/batch'
import { stockMovements } from '../../db/schema/inventory'
import { invoices } from '../../db/schema/sales'
import { buildAuditLog } from '../audit'
import { buildCredit } from '../debt'
import type { Actor, ServiceDeps } from '../deps'
import { workingStore } from '../inventory-docs'
import { buildStockMovements } from '../stock'

/**
 * R5: Admin huỷ hoá đơn bán của cửa hàng đang làm việc. Một batch (R2): DONE → CANCELLED (trigger
 * chỉ cho đúng bước này, huỷ lần hai bị huỷ cả batch) → audit kèm lý do → bút toán đảo sổ kho (R1)
 * → trừ lại phần đã ghi nợ (R11). Hoá đơn và dòng sổ đã lưu không đổi nên đọc trước batch là đúng.
 */
export async function cancelInvoice(
  deps: ServiceDeps,
  actor: Actor,
  id: string,
  input: CancelDocInput,
): Promise<CancelledDoc> {
  if (actor.role !== 'ADMIN') {
    throw new DomainError(ErrorCode.Forbidden, 'Chỉ Admin được huỷ hoá đơn')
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
    .where(and(eq(invoices.id, id), eq(invoices.storeId, storeId), eq(invoices.type, 'SALE')))
    .get()
  if (!invoice) throw new DomainError(ErrorCode.NotFound, 'Không tìm thấy hoá đơn')
  if (invoice.status === 'CANCELLED') {
    throw new DomainError(ErrorCode.DocumentCompleted, 'Hoá đơn đã huỷ trước đó')
  }

  const sold = await db
    .select({
      productId: stockMovements.productId,
      warehouseId: stockMovements.warehouseId,
      quantityChange: stockMovements.quantityChange,
    })
    .from(stockMovements)
    .where(and(eq(stockMovements.refType, 'INVOICE'), eq(stockMovements.refId, id)))
    .orderBy(sql`stock_movements.rowid DESC`)
  if (sold.length === 0) {
    throw new DomainError(ErrorCode.InternalError, 'Hoá đơn không có dòng sổ kho')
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
      action: 'invoice.cancel',
      entity: 'invoice',
      entityId: id,
      reason: input.reason,
      payload: { invoiceNo: invoice.invoiceNo },
    }),
    ...buildStockMovements(db, {
      lines: sold.map((line) => ({ ...line, quantityChange: -line.quantityChange })),
      refType: 'INVOICE',
      refId: id,
      createdBy: actor.userId,
      now,
      newId,
    }),
    ...(customerId !== null && debtAmount > 0
      ? buildCredit(db, {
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
