import { DomainError, ErrorCode, type ReturnableInvoice } from '@kimhuyhoang/shared'
import { and, eq } from 'drizzle-orm'
import { runBatch } from '../../db/batch'
import type { Database } from '../../db/client'
import { returnStateQueries } from '../../db/queries/sale-returns'
import { invoices } from '../../db/schema/sales'
import type { Actor, ServiceDeps } from '../deps'
import { workingStore } from '../inventory-docs'

/**
 * R12: hoá đơn bán mà người gọi được trả hàng: thuộc cửa hàng đang làm việc; nhân viên chỉ trả được
 * hoá đơn do mình nhập.
 */
export async function findSaleToReturn(db: Database, actor: Actor, id: string) {
  const sale = await db
    .select({
      id: invoices.id,
      status: invoices.status,
      customerId: invoices.customerId,
      subtotal: invoices.subtotal,
      total: invoices.total,
    })
    .from(invoices)
    .where(
      and(
        eq(invoices.id, id),
        eq(invoices.type, 'SALE'),
        eq(invoices.storeId, workingStore(actor)),
        actor.role === 'ADMIN' ? undefined : eq(invoices.createdBy, actor.userId),
      ),
    )
    .get()
  if (!sale) throw new DomainError(ErrorCode.NotFound, 'Không tìm thấy hoá đơn')
  return sale
}

/** Trạng thái trả hàng của một hoá đơn, đọc trong một batch để ba phần khớp nhau. */
export async function readReturnState(db: Database, sale: { id: string; subtotal: number; total: number }) {
  const [lines, returned, [debt]] = await runBatch(db, [...returnStateQueries(db, sale.id)])
  const done = returned.filter((row) => row.status === 'DONE')
  return {
    subtotal: sale.subtotal,
    total: sale.total,
    returnedSubtotal: done.reduce((sum, row) => sum + row.subtotal, 0),
    returnedTotal: done.reduce((sum, row) => sum + row.total, 0),
    debtReducible: debt?.debtReducible ?? 0,
    lines,
    // `subtotal` của từng phiếu chỉ dùng để cộng ở trên, không thuộc response.
    returns: returned.map(({ id, docNo, status, total, debtAmount, paidCash, paidTransfer, createdAt }) => ({
      id,
      docNo,
      status,
      total,
      debtAmount,
      paidCash,
      paidTransfer,
      createdAt,
    })),
  }
}

/** F5: những gì còn trả được của một hoá đơn, và các phiếu trả đã lập. */
export async function getReturnableInvoice(
  { db }: ServiceDeps,
  actor: Actor,
  id: string,
): Promise<ReturnableInvoice> {
  return readReturnState(db, await findSaleToReturn(db, actor, id))
}
