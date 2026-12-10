import {
  type Customer,
  type CustomerList,
  type CustomerQuery,
  DomainError,
  ErrorCode,
} from '@kimhuyhoang/shared'
import { eq } from 'drizzle-orm'
import { customerListClauses } from '../../db/queries/customer-list'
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

export async function listCustomers(
  deps: ServiceDeps,
  { limit, cursor, q }: CustomerQuery,
): Promise<CustomerList> {
  const { where, orderBy } = customerListClauses({
    q,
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

export async function getCustomer({ db }: ServiceDeps, id: string): Promise<Customer> {
  const customer = await db.select(customerColumns).from(customers).where(eq(customers.id, id)).get()
  if (!customer) throw customerNotFound()
  return customer
}
