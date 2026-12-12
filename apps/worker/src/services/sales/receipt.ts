import { DomainError, ErrorCode, type InvoiceReceipt } from '@kimhuyhoang/shared'
import { and, desc, eq, gt, lte, sql } from 'drizzle-orm'
import type { Database } from '../../db/client'
import { apiTokens } from '../../db/schema/api-tokens'
import { customerDebtLedger, customers } from '../../db/schema/customers'
import { invoices } from '../../db/schema/sales'
import { stores } from '../../db/schema/stores'
import { users } from '../../db/schema/users'
import type { Actor, ServiceDeps } from '../deps'
import { workingStore } from '../inventory-docs'
import { toStore } from '../stores'
import { type InvoiceScope, readInvoice, seesAllSellers } from './read'

/**
 * F5: dữ liệu in một hoá đơn. R12: User chỉ in được hoá đơn của mình ở cửa hàng đang làm việc;
 * API token (R14) đọc được mọi hoá đơn của cửa hàng nó gắn vào.
 */
export async function getInvoiceReceipt(
  { db }: ServiceDeps,
  actor: Actor,
  id: string,
): Promise<InvoiceReceipt> {
  const invoice = await readInvoice(db, id, scopeFor(actor))
  const header = invoice && (await readHeader(db, id))
  if (!invoice || !header) throw new DomainError(ErrorCode.NotFound, 'Không tìm thấy hoá đơn')
  const { sellerName, customerName, customerPhone, apiToken } = header
  const { name, address, phone, receiptFooter } = toStore(header.store)
  return {
    ...invoice,
    store: { name, address, phone, receiptFooter },
    sellerName,
    apiToken: actor.role === 'ADMIN' ? apiToken : null,
    customer: customerName === null ? null : { name: customerName, phone: customerPhone },
    debt: invoice.customerId === null ? null : await debtAround(db, invoice.customerId, invoice),
  }
}

function scopeFor(actor: Actor): InvoiceScope {
  if (actor.role === 'ADMIN') return 'all'
  const storeId = workingStore(actor)
  return seesAllSellers(actor) ? { storeId } : { storeId, createdBy: actor.userId }
}

const readHeader = (db: Database, id: string) =>
  db
    .select({
      store: stores,
      sellerName: users.fullName,
      customerName: customers.name,
      customerPhone: customers.phone,
      apiToken: { id: apiTokens.id, name: apiTokens.name, createdAt: apiTokens.createdAt },
    })
    .from(invoices)
    .innerJoin(stores, eq(stores.id, invoices.storeId))
    .innerJoin(users, eq(users.id, invoices.createdBy))
    .leftJoin(customers, eq(customers.id, invoices.customerId))
    .leftJoin(apiTokens, eq(apiTokens.id, invoices.apiTokenId))
    .where(eq(invoices.id, id))
    .get()

/**
 * R11: nợ cũ và nợ mới lấy từ sổ công nợ tại thời điểm lập hoá đơn, nên in lại sau khi khách đã
 * trả nợ vẫn ra đúng số trên bản in đầu.
 */
async function debtAround(
  db: Database,
  customerId: string,
  { id, createdAt }: { id: string; createdAt: number },
): Promise<{ before: number; after: number }> {
  // Bút toán ghi nợ của chính hoá đơn (số dương; bút toán đảo khi huỷ là số âm). Nó mang cùng
  // `created_at` với hoá đơn, lọc theo đó để đi đúng index thay vì đọc cả sổ nợ của khách.
  const own = await db
    .select({ amount: customerDebtLedger.amount, after: customerDebtLedger.balanceAfter })
    .from(customerDebtLedger)
    .where(
      and(
        eq(customerDebtLedger.customerId, customerId),
        eq(customerDebtLedger.createdAt, createdAt),
        eq(customerDebtLedger.refType, 'INVOICE'),
        eq(customerDebtLedger.refId, id),
        gt(customerDebtLedger.amount, 0),
      ),
    )
    .get()
  if (own) return { before: own.after - own.amount, after: own.after }
  // Khách trả đủ: dư nợ không đổi, là số sau bút toán gần nhất tính tới lúc đó.
  const last = await db
    .select({ after: customerDebtLedger.balanceAfter })
    .from(customerDebtLedger)
    .where(and(eq(customerDebtLedger.customerId, customerId), lte(customerDebtLedger.createdAt, createdAt)))
    .orderBy(desc(customerDebtLedger.createdAt), desc(sql`rowid`))
    .limit(1)
    .get()
  const balance = last?.after ?? 0
  return { before: balance, after: balance }
}
