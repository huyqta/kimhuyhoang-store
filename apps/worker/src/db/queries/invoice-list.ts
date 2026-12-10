import type { InvoiceQuery } from '@kimhuyhoang/shared'
import { and, asc, desc, eq, gte, lt } from 'drizzle-orm'
import { dayWindow } from '../../lib/date-range'
import { invoices } from '../schema/sales'

export type InvoiceListFilter = Pick<
  InvoiceQuery,
  'from' | 'to' | 'status' | 'createdBy' | 'customerId' | 'sort' | 'order'
> & {
  /** R12: lấy từ phiên. */
  storeId: string
  /** R12: người gọi chỉ được thấy hoá đơn do người này lập. */
  onlyBy?: string | undefined
}

const SORT_COLUMNS = { soldAt: invoices.soldAt }

/** Điều kiện và thứ tự của lịch sử bán hàng; chạy trên index `(store_id, sold_at, id)` (ADR 0008). */
export function invoiceListClauses({
  storeId,
  onlyBy,
  status,
  createdBy,
  customerId,
  sort,
  order,
  ...range
}: InvoiceListFilter) {
  const { start, end } = dayWindow(range)
  const direction = order === 'asc' ? asc : desc
  return {
    where: and(
      eq(invoices.storeId, storeId),
      eq(invoices.type, 'SALE'),
      onlyBy === undefined ? undefined : eq(invoices.createdBy, onlyBy),
      createdBy === undefined ? undefined : eq(invoices.createdBy, createdBy),
      customerId === undefined ? undefined : eq(invoices.customerId, customerId),
      status && eq(invoices.status, status),
      start === undefined ? undefined : gte(invoices.soldAt, start),
      end === undefined ? undefined : lt(invoices.soldAt, end),
    ),
    // `id` làm khoá phụ để thứ tự giữa các trang ổn định.
    orderBy: [direction(SORT_COLUMNS[sort]), direction(invoices.id)],
  }
}
