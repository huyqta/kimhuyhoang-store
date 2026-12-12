import type { InvoiceList, InvoiceListQuery } from '@kimhuyhoang/shared'
import { and, asc, desc, eq, gte, lt, sql } from 'drizzle-orm'
import { dayWindow } from '../../lib/date-range'
import { invoices } from '../schema/sales'

type InvoiceReturnStatus = InvoiceList['items'][number]['returnStatus']

export type InvoiceListFilter = Omit<InvoiceListQuery, 'page' | 'pageSize'> & {
  /** R12: lấy từ phiên. */
  storeId: string
}

const SORT_COLUMNS = { soldAt: invoices.soldAt }

/**
 * F5: hàng trả của từng hoá đơn trên trang, chỉ tính phiếu chưa huỷ (R5). Trạng thái xét theo số
 * lượng vì tiền không đủ: hàng giá 0đ trả hay chưa thì tổng tiền vẫn thế. R3: mỗi hàng không trả
 * quá số đã bán nên so hai tổng là đủ. Subquery chạy trên index `invoices_by_original`; cột của bảng ngoài ghi đủ tên bảng vì drizzle bỏ tiền tố trong subquery.
 */
export const invoiceReturnColumns = {
  returnedTotal: sql<number>`(
    SELECT COALESCE(SUM(r.total), 0) FROM invoices AS r
    WHERE r.original_invoice_id = invoices.id AND r.status = 'DONE'
  )`,
  returnStatus: sql<InvoiceReturnStatus>`CASE
    WHEN NOT EXISTS (
      SELECT 1 FROM invoices AS r WHERE r.original_invoice_id = invoices.id AND r.status = 'DONE'
    ) THEN 'NONE'
    WHEN (SELECT SUM(quantity) FROM invoice_items WHERE invoice_id = invoices.id) > (
      SELECT SUM(ri.quantity) FROM invoices AS r
      JOIN invoice_items AS ri ON ri.invoice_id = r.id
      WHERE r.original_invoice_id = invoices.id AND r.status = 'DONE'
    ) THEN 'PARTIAL'
    ELSE 'FULL'
  END`,
}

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
