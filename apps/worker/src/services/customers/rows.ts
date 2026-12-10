import { DomainError, ErrorCode } from '@kimhuyhoang/shared'
import { sql } from 'drizzle-orm'
import { customers } from '../../db/schema/customers'

export const customerColumns = {
  id: customers.id,
  code: customers.code,
  name: customers.name,
  phone: sql<string>`coalesce(${customers.phone}, '')`,
  address: sql<string>`coalesce(${customers.address}, '')`,
  groupName: sql<string>`coalesce(${customers.groupName}, '')`,
  debtLimit: customers.debtLimit,
  debtBalance: customers.debtBalance,
  note: customers.note,
}

export const customerNotFound = () => new DomainError(ErrorCode.NotFound, 'Không tìm thấy khách hàng')
