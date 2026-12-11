import {
  type CreateSaleReturnInput,
  DomainError,
  ErrorCode,
  returnTotals,
  type SaleReturn,
} from '@kimhuyhoang/shared'
import { and, eq, sql } from 'drizzle-orm'
import { runBatchOnce, type Statements } from '../../db/batch'
import type { Database } from '../../db/client'
import { debtReducible, saleReturnColumns } from '../../db/queries/sale-returns'
import { invoiceItems, invoices } from '../../db/schema/sales'
import { buildCredit } from '../debt'
import type { Actor, ServiceDeps } from '../deps'
import { buildDocNumber } from '../doc-numbers'
import { workingStore } from '../inventory-docs'
import { buildStockMovements } from '../stock'
import { sellingWarehouse } from './read'
import { findSaleToReturn, readReturnState } from './returnable'

/**
 * F5: lưu phiếu trả của một hoá đơn trong một batch (R2): số phiếu (R8) → phiếu → dòng hàng (giữ
 * giá vốn lúc bán, R6) → cộng lại tồn (R1) → trừ nợ của hoá đơn gốc trước, phần dư hoàn tiền (R11).
 * Gửi lại cùng ID trả phiếu đã lưu (R13).
 */
export async function createSaleReturn(
  deps: ServiceDeps,
  actor: Actor,
  invoiceId: string,
  input: CreateSaleReturnInput,
): Promise<{ saleReturn: SaleReturn; replayed: boolean }> {
  const { db, newId } = deps
  const storeId = workingStore(actor)
  const read = () => readSaleReturn(db, input.id, { invoiceId, storeId, createdBy: actor.userId })
  // R13: đọc trước, nếu không lần gửi lại bị báo trả quá số còn lại.
  const existing = await read()
  if (existing) return { saleReturn: existing, replayed: true }

  // R13: lần gửi trước có thể vừa lưu xong sau câu đọc ở trên, làm các kiểm tra dưới đây thất bại.
  // Báo lỗi lúc đó khiến trình duyệt tưởng phiếu chưa lưu.
  const replayOrThrow = async (error: DomainError) => {
    const saved = await read()
    if (saved) return { saleReturn: saved, replayed: true }
    throw error
  }

  const sale = await findSaleToReturn(db, actor, invoiceId)
  if (sale.status === 'CANCELLED') {
    return replayOrThrow(
      new DomainError(ErrorCode.DocumentCompleted, 'Hoá đơn đã huỷ nên không trả hàng được'),
    )
  }
  const state = await readReturnState(db, sale)
  const priced = returnTotals(state, input.items)
  if (!priced) {
    return replayOrThrow(
      new DomainError(ErrorCode.ReturnQuantityExceeded, 'Số lượng trả vượt số còn lại trên hoá đơn'),
    )
  }
  const debtAmount = Math.min(priced.total, state.debtReducible)
  const refund = priced.total - debtAmount
  const now = deps.now()
  const warehouseId = await sellingWarehouse(db, storeId)
  const { increment, docNo } = buildDocNumber(db, storeId, 'TH')
  const entry = { refId: input.id, createdBy: actor.userId, now, newId }

  const statements: Statements = [
    increment,
    db.insert(invoices).values({
      id: input.id,
      invoiceNo: docNo,
      storeId,
      warehouseId,
      type: 'RETURN',
      originalInvoiceId: invoiceId,
      customerId: sale.customerId,
      subtotal: priced.subtotal,
      discount: priced.discount,
      total: priced.total,
      paidCash: input.refundMethod === 'CASH' ? refund : 0,
      paidTransfer: input.refundMethod === 'TRANSFER' ? refund : 0,
      debtAmount,
      status: 'DONE',
      soldAt: now,
      createdBy: actor.userId,
      createdAt: now,
    }),
    buildItemsInsert(deps, priced.lines, {
      returnId: input.id,
      invoiceId,
      // R4: mọi số ở trên tính từ trạng thái đã đọc; trạng thái đó phải còn nguyên lúc ghi.
      unchanged: sql`
        (SELECT status FROM invoices WHERE id = ${invoiceId}) = 'DONE'
        AND ${sameReturns(invoiceId, input.id, state.returns)}
        AND MIN(${priced.total}, ${debtReducible(invoiceId, input.id)}) = ${debtAmount}`,
    }),
    ...buildStockMovements(db, {
      ...entry,
      refType: 'INVOICE',
      lines: priced.lines.map(({ productId, quantity }) => ({
        productId,
        warehouseId,
        quantityChange: quantity,
      })),
    }),
    ...(sale.customerId !== null && debtAmount > 0
      ? buildCredit(db, {
          ...entry,
          customerId: sale.customerId,
          storeId,
          amount: debtAmount,
          refType: 'INVOICE',
        })
      : []),
  ]

  const result = await runBatchOnce(db, statements, {
    idTable: invoices,
    load: read,
    constraints: CONSTRAINT_ERRORS,
  })
  if (result.replayed) return { saleReturn: result.existing, replayed: true }
  const saleReturn = await read()
  if (!saleReturn) throw new DomainError(ErrorCode.NotFound, 'Không tìm thấy phiếu trả')
  return { saleReturn, replayed: false }
}

/**
 * Chưa có phiếu trả nào được lập hay bị huỷ từ lúc đọc. Phiếu chỉ thêm và chỉ đi từ `DONE` sang
 * `CANCELLED`, nên cả hai số đếm còn nguyên nghĩa là tập phiếu còn hiệu lực còn nguyên.
 */
function sameReturns(invoiceId: string, ownId: string, seen: { status: string }[]) {
  const done = seen.filter((row) => row.status === 'DONE').length
  return sql`(SELECT COUNT(*) = ${seen.length} AND COUNT(*) FILTER (WHERE status = 'DONE') = ${done}
    FROM invoices WHERE original_invoice_id = ${invoiceId} AND id <> ${ownId})`
}

const CONSTRAINT_ERRORS = {
  // Câu insert dòng hàng cố ý để trống giá vốn khi hoá đơn đã đổi sau lúc đọc.
  'NOT NULL constraint failed: invoice_items.cost_price': () =>
    new DomainError(ErrorCode.InvoiceChanged, 'Hoá đơn vừa thay đổi, hãy mở lại rồi trả hàng'),
}

/**
 * SQLite không cho `RAISE` ngoài trigger: `unchanged` sai thì giá vốn là NULL, cột `NOT NULL` huỷ
 * cả batch.
 */
function buildItemsInsert(
  { db, newId }: ServiceDeps,
  lines: NonNullable<ReturnType<typeof returnTotals>>['lines'],
  {
    returnId,
    invoiceId,
    unchanged,
  }: { returnId: string; invoiceId: string; unchanged: ReturnType<typeof sql> },
) {
  const json = JSON.stringify(lines.map((line) => ({ id: newId(), ...line })))
  // `insert().select(sql)` ghi theo thứ tự cột khai báo trong schema.
  return db.insert(invoiceItems).select(
    sql`SELECT value ->> 'id', ${returnId}, value ->> 'productId', value ->> 'quantity',
        value ->> 'unitPrice', value ->> 'discount',
        (SELECT cost_price FROM invoice_items AS sold
          WHERE sold.invoice_id = ${invoiceId} AND sold.product_id = value ->> 'productId'
            AND ${unchanged}),
        value ->> 'lineTotal'
      FROM json_each(${json})`,
  )
}

/** Phiếu trả đã lưu của đúng hoá đơn, cửa hàng và người lập (R12). */
function readSaleReturn(
  db: Database,
  id: string,
  { invoiceId, storeId, createdBy }: { invoiceId: string; storeId: string; createdBy: string },
): Promise<SaleReturn | undefined> {
  return db
    .select(saleReturnColumns)
    .from(invoices)
    .where(
      and(
        eq(invoices.id, id),
        eq(invoices.type, 'RETURN'),
        eq(invoices.originalInvoiceId, invoiceId),
        eq(invoices.storeId, storeId),
        eq(invoices.createdBy, createdBy),
      ),
    )
    .get()
}
