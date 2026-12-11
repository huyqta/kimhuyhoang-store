import {
  type Customer,
  type CustomerList,
  type CustomerQuery,
  type DebtorList,
  DomainError,
  ErrorCode,
  type PageQuery,
} from '@kimhuyhoang/shared'
import { eq } from 'drizzle-orm'
import { type CustomerFilter, customerListClauses, topDebtorsQuery } from '../../db/queries/customer-list'
import { openDebtByStore } from '../../db/queries/open-invoices'
import { customers } from '../../db/schema/customers'
import { decodeIdCursor, toPage } from '../../lib/cursor'
import type { ServiceDeps } from '../deps'
import { customerColumns, customerNotFound } from './rows'

// Khách hàng dùng chung toàn chuỗi nên không lọc theo cửa hàng.

/** Con trỏ chỉ giữ id (tên có thể dài hơn giới hạn của cursor) nên đọc lại tên của dòng đó. */
async function rowAfter({ db }: ServiceDeps, cursor: string) {
  const row = await db
    .select({ id: customers.id, nameUnaccent: customers.nameUnaccent })
    .from(customers)
    .where(eq(customers.id, decodeIdCursor(cursor)))
    .get()
  if (!row) throw new DomainError(ErrorCode.ValidationError, 'Danh sách đã thay đổi, hãy tải lại')
  return row
}

async function customerPage(
  deps: ServiceDeps,
  { limit, cursor }: PageQuery,
  filter: Omit<CustomerFilter, 'after'>,
) {
  const { where, orderBy } = customerListClauses({
    ...filter,
    after: cursor ? await rowAfter(deps, cursor) : undefined,
  })
  const rows = await deps.db
    .select(customerColumns)
    .from(customers)
    .where(where)
    .orderBy(...orderBy)
    .limit(limit + 1)
  return toPage(rows, limit, (row) => ({ id: row.id }))
}

export function listCustomers(deps: ServiceDeps, { q, ...page }: CustomerQuery): Promise<CustomerList> {
  return customerPage(deps, page, { q })
}

type OpenDebtRow = DebtorList['items'][number]['openByStore'][number] & { customerId: string }

/** F8: khách còn dư nợ (R11), kèm phần hoá đơn chưa trả ở từng cửa hàng. */
export async function listDebtors(deps: ServiceDeps, page: PageQuery): Promise<DebtorList> {
  const { items, nextCursor } = await customerPage(deps, page, { owing: true })
  const open = await deps.db.all<OpenDebtRow>(openDebtByStore(items.map((customer) => customer.id)))
  const byCustomer = new Map<string, DebtorList['items'][number]['openByStore']>()
  for (const { customerId, ...store } of open) {
    byCustomer.set(customerId, [...(byCustomer.get(customerId) ?? []), store])
  }
  return {
    items: items.map((customer) => ({ ...customer, openByStore: byCustomer.get(customer.id) ?? [] })),
    nextCursor,
  }
}

/** Vài khách nợ nhiều nhất (R11). */
export const listTopDebtors = ({ db }: ServiceDeps, limit: number) => topDebtorsQuery(db, limit)

export async function getCustomer({ db }: ServiceDeps, id: string): Promise<Customer> {
  const customer = await db.select(customerColumns).from(customers).where(eq(customers.id, id)).get()
  if (!customer) throw customerNotFound()
  return customer
}
