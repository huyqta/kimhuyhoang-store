import { and, asc, eq, gte, lt, sql, type SQL } from 'drizzle-orm'
import type { Database } from '../client'
import { invoices } from '../schema/sales'
import { stores } from '../schema/stores'

/** Các số của `SalesSummary` trên những dòng `invoices` đã lọc. Phiếu trả không đếm là hoá đơn. */
export const salesSummaryColumns = {
  revenue: sql<number>`coalesce(sum(CASE WHEN ${invoices.type} = 'SALE' THEN ${invoices.total} END), 0)`,
  invoiceCount: sql<number>`count(CASE WHEN ${invoices.type} = 'SALE' THEN 1 END)`,
  returnTotal: sql<number>`coalesce(sum(CASE WHEN ${invoices.type} = 'RETURN' THEN ${invoices.total} END), 0)`,
}

/** R5: chứng từ chưa huỷ có ngày bán (phiếu trả: ngày lập) trong `[start, end)`. */
export const doneWithin = ({ start, end }: { start: number; end: number }) =>
  and(eq(invoices.status, 'DONE'), gte(invoices.soldAt, start), lt(invoices.soldAt, end))

/**
 * Doanh số của một người: hoá đơn họ nhập, và phiếu trả của các hoá đơn đó, kể cả phiếu do Admin
 * lập. Cột của bảng ngoài phải ghi đủ tên bảng: drizzle bỏ tiền tố trong subquery.
 */
export const soldBy = (userId: string): SQL =>
  sql`CASE WHEN ${invoices.type} = 'SALE' THEN ${invoices.createdBy}
    ELSE (SELECT sale.created_by FROM invoices AS sale WHERE sale.id = invoices.original_invoice_id)
    END = ${userId}`

/** Doanh số trong `range` của từng cửa hàng đang hoạt động, kể cả cửa hàng chưa bán được gì. */
export const storeComparisonQuery = (db: Database, range: { start: number; end: number }) =>
  db
    .select({ storeId: stores.id, storeName: stores.name, ...salesSummaryColumns })
    .from(stores)
    .leftJoin(invoices, and(eq(invoices.storeId, stores.id), doneWithin(range)))
    .where(eq(stores.isActive, true))
    .groupBy(stores.id)
    .orderBy(asc(stores.name), asc(stores.id))
