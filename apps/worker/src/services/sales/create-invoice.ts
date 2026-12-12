import { type CreateInvoiceInput, DomainError, ErrorCode, type Invoice } from '@kimhuyhoang/shared'
import { sql } from 'drizzle-orm'
import { FOREIGN_KEY_FAILED, runBatchOnce, type Statements } from '../../db/batch'
import { customers } from '../../db/schema/customers'
import { invoiceItems, invoices } from '../../db/schema/sales'
import { buildAuditLog } from '../audit'
import { customerNotFound } from '../customers'
import { buildDebit } from '../debt'
import type { Actor, ServiceDeps } from '../deps'
import { buildDocNumber } from '../doc-numbers'
import { workingStore } from '../inventory-docs'
import { buildStockMovements } from '../stock'
import { priceInvoice, type PricedInvoice } from './pricing'
import { readInvoice, sellingWarehouse } from './read'
import { resolveSoldAt } from './sold-at'

/**
 * F5: lưu hoá đơn bán trong một batch (R2): số hoá đơn (R8) → hoá đơn → dòng hàng (kèm giá vốn,
 * R6) → sổ kho (R1) → sổ công nợ (R11). Vượt tồn (R3), hàng ngừng bán (R10), khách không được nợ
 * hay vượt hạn mức đều bị chặn bằng SQL trong batch (R4). Gửi lại cùng ID trả hoá đơn đã lưu (R13).
 */
export async function createInvoice(
  deps: ServiceDeps,
  actor: Actor,
  input: CreateInvoiceInput,
): Promise<{ invoice: Invoice; replayed: boolean }> {
  const { db } = deps
  const storeId = workingStore(actor)
  const read = () => readInvoice(db, input.id, { storeId, createdBy: actor.userId })
  // R13: đọc trước các kiểm tra phụ thuộc thời điểm (ngày bán, vai trò, kho), nếu không lần gửi
  // lại có thể báo lỗi dù hoá đơn đã lưu. Hai request cùng lúc vẫn do khoá chính trong batch chặn.
  const existing = await read()
  if (existing) return { invoice: existing, replayed: true }
  if (input.allowOverLimit && actor.role !== 'ADMIN') {
    throw new DomainError(ErrorCode.Forbidden, 'Chỉ Admin được cho nợ vượt hạn mức')
  }
  const priced = priceInvoice(input)
  const now = deps.now()
  const soldAt = resolveSoldAt(input.soldDate, now)
  const warehouseId = await sellingWarehouse(db, storeId)
  const { increment, docNo } = buildDocNumber(db, storeId, 'HD')
  const header = { storeId, warehouseId, soldAt, createdBy: actor.userId, createdAt: now }

  const statements: Statements = [
    increment,
    db.insert(invoices).values({
      id: input.id,
      invoiceNo: docNo,
      type: 'SALE',
      status: 'DONE',
      customerId: input.customerId,
      subtotal: priced.subtotal,
      discount: input.discount,
      total: priced.total,
      paidCash: input.paidCash,
      paidTransfer: input.paidTransfer,
      debtAmount: priced.debtAmount,
      apiTokenId: actor.apiTokenId, // R14
      ...header,
    }),
    buildItemsInsert(deps, input.id, priced),
    ...buildStockMovements(db, {
      lines: priced.lines.map(({ productId, quantity }) => ({
        productId,
        warehouseId,
        quantityChange: -quantity,
      })),
      refType: 'INVOICE',
      refId: input.id,
      createdBy: actor.userId,
      now,
      newId: deps.newId,
    }),
    ...buildDebtStatements(deps, actor, input, { storeId, amount: priced.debtAmount, now }),
  ]

  const result = await runBatchOnce(db, statements, {
    idTable: invoices,
    load: read,
    constraints: CONSTRAINT_ERRORS,
  })
  if (result.replayed) return { invoice: result.existing, replayed: true }
  const invoice = await read()
  if (!invoice) throw new DomainError(ErrorCode.NotFound, 'Không tìm thấy hoá đơn')
  return { invoice, replayed: false }
}

const CONSTRAINT_ERRORS = {
  // Câu insert dòng hàng để trống giá vốn khi hàng không tồn tại hoặc đã ngừng bán.
  'NOT NULL constraint failed: invoice_items.cost_price': () =>
    new DomainError(ErrorCode.NotFound, 'Có hàng không tồn tại hoặc đã ngừng kinh doanh'),
  // Hai chuỗi dưới do câu lệnh chặn trong `buildDebtStatements` cố ý gây ra.
  'NOT NULL constraint failed: customers.name': () =>
    new DomainError(ErrorCode.DebtCustomerRequired, 'Khách cần có số điện thoại mới được ghi nợ'),
  'NOT NULL constraint failed: customers.debt_balance': () =>
    new DomainError(ErrorCode.DebtLimitExceeded, 'Khách vượt hạn mức nợ'),
  // Hàng và kho đã được kiểm tra trước đó, nên khoá ngoại còn lại là khách.
  [FOREIGN_KEY_FAILED]: customerNotFound,
}

function buildItemsInsert({ db, newId }: ServiceDeps, invoiceId: string, { lines }: PricedInvoice) {
  const json = JSON.stringify(lines.map((line) => ({ id: newId(), ...line })))
  // `insert().select(sql)` ghi theo thứ tự cột khai báo trong schema.
  return db.insert(invoiceItems).select(
    sql`SELECT value ->> 'id', ${invoiceId}, value ->> 'productId', value ->> 'quantity',
        value ->> 'unitPrice', value ->> 'discount',
        (SELECT cost_price FROM products WHERE id = value ->> 'productId' AND is_active = 1),
        value ->> 'lineTotal'
      FROM json_each(${json})`,
  )
}

/**
 * R11: ghi nợ phần chưa trả. SQLite không cho `RAISE` ngoài trigger, nên điều kiện sai thì cố ý
 * ghi NULL vào cột `NOT NULL` để huỷ cả batch; đứng sau câu ghi nợ nên thấy dư nợ mới (R4).
 */
function buildDebtStatements(
  deps: ServiceDeps,
  actor: Actor,
  { id, customerId, allowOverLimit }: CreateInvoiceInput,
  { storeId, amount, now }: { storeId: string; amount: number; now: number },
) {
  if (amount === 0 || customerId === null) return []
  const { db } = deps
  const isCustomer = sql`${customers.id} = ${customerId}`
  const isOverLimit = sql`${customers.debtBalance} > ${customers.debtLimit}`
  return [
    db
      .update(customers)
      .set({ name: sql`NULL` })
      .where(sql`${isCustomer} AND ${customers.phone} IS NULL`),
    ...buildDebit(db, {
      customerId,
      storeId,
      amount,
      refType: 'INVOICE',
      refId: id,
      createdBy: actor.userId,
      now,
      newId: deps.newId,
    }),
    allowOverLimit
      ? buildAuditLog(
          deps,
          actor,
          {
            action: 'invoice.over-debt-limit',
            entity: 'invoice',
            entityId: id,
            payload: { customerId, amount },
          },
          sql`EXISTS (SELECT 1 FROM ${customers} WHERE ${isCustomer} AND ${isOverLimit})`,
        )
      : db
          .update(customers)
          .set({ debtBalance: sql`NULL` })
          .where(sql`${isCustomer} AND ${isOverLimit}`),
  ]
}
