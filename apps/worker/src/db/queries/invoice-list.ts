import type { InvoiceListQuery } from '@kimhuyhoang/shared'
import { and, asc, desc, eq, gte, lt } from 'drizzle-orm'
import { dayWindow } from '../../lib/date-range'
import { invoices } from '../schema/sales'

export type InvoiceListFilter = Omit<InvoiceListQuery, 'page' | 'pageSize'> & {
  /** R12: lấy từ phiên. */
  storeId: string
}

const SORT_COLUMNS = { soldAt: invoices.soldAt }

/** Điều kiện và thứ tự của lịch sử bán hàng, chạy trên index `(store_id, sold_at, id)` (ADR 0008). */
export function invoiceListClauses({
  storeId,
  status,
  customerId,
  createdBy,
  sort,
  order,
  ...range
}: InvoiceListFilter) {
  const { start, end } = dayWindow(range)
  const direction = order === 'asc' ? asc : desc
  return {
    where: and(
      eq(invoices.storeId, storeId),
      // Phiếu trả (#36) nằm chung bảng nhưng không phải đơn bán.
      eq(invoices.type, 'SALE'),
      status && eq(invoices.status, status),
      customerId === undefined ? undefined : eq(invoices.customerId, customerId),
      createdBy === undefined ? undefined : eq(invoices.createdBy, createdBy),
      start === undefined ? undefined : gte(invoices.soldAt, start),
      end === undefined ? undefined : lt(invoices.soldAt, end),
    ),
    // `id` làm khoá phụ để thứ tự giữa các trang ổn định.
    orderBy: [direction(SORT_COLUMNS[sort]), direction(invoices.id)],
  }
}
