import { type SalesReportGroup, TOP_PRODUCTS_LIMIT, VN_OFFSET_MS } from '@kimhuyhoang/shared'
import { and, asc, desc, eq, sql, type SQL } from 'drizzle-orm'
import type { Database } from '../client'
import { products } from '../schema/catalog'
import { invoiceItems, invoices } from '../schema/sales'
import { stores } from '../schema/stores'
import { doneWithin, salesSummaryColumns } from './daily-sales'

export interface SalesReportFilter {
  /** Unix ms, kỳ là `[start, end)`. */
  range: { start: number; end: number }
  storeId?: string | undefined
}

/**
 * Chứng từ trong kỳ của từng cửa hàng đang lọc. Dùng cùng `.from(stores).crossJoin(invoices)`:
 * SQLite không đổi thứ tự của `CROSS JOIN`, nên luôn đi từ cửa hàng vào index
 * `(store_id, sold_at, id)`. Để nó tự chọn thì khi xem mọi cửa hàng nó quét cả bảng.
 */
const documentsIn = ({ range, storeId }: SalesReportFilter) =>
  and(storeId ? eq(stores.id, storeId) : undefined, eq(invoices.storeId, stores.id), doneWithin(range))

/** Phiếu trả mang dấu âm. */
const signed = (value: SQL) => sql`CASE WHEN ${invoices.type} = 'SALE' THEN ${value} ELSE -(${value}) END`

/**
 * R6, R9: giá vốn lưu trên dòng hoá đơn × số lượng (× 1000), làm tròn half-up từng dòng bằng phép
 * chia số nguyên, giống `lineAmount`. Cột của bảng ngoài phải ghi đủ tên bảng: drizzle bỏ tiền tố
 * trong subquery.
 */
const invoiceCost = sql`(SELECT COALESCE(SUM((ii.cost_price * ii.quantity + 500) / 1000), 0)
  FROM invoice_items AS ii WHERE ii.invoice_id = invoices.id)`

const vnDate = (format: string) =>
  sql<string>`strftime(${sql.raw(`'${format}'`)}, (${invoices.soldAt} + ${sql.raw(String(VN_OFFSET_MS))}) / 1000, 'unixepoch')`

const GROUPS = {
  day: { key: vnDate('%Y-%m-%d'), storeName: sql<null>`NULL` },
  month: { key: vnDate('%Y-%m'), storeName: sql<null>`NULL` },
  store: { key: sql<string>`${stores.id}`, storeName: sql<string>`${stores.name}` },
}

/** Doanh số và giá vốn của từng ngày, tháng hoặc cửa hàng có chứng từ trong kỳ. */
export function salesReportQuery(db: Database, filter: SalesReportFilter, groupBy: SalesReportGroup) {
  const { key, storeName } = GROUPS[groupBy]
  const { revenue, invoiceCount, returnTotal } = salesSummaryColumns
  return db
    .select({
      key: key.as('group_key'),
      storeName: storeName.as('store_name'),
      invoiceCount,
      salesTotal: revenue,
      returnTotal,
      cost: sql<number>`sum(${signed(invoiceCost)})`,
    })
    .from(stores)
    .crossJoin(invoices)
    .where(documentsIn(filter))
    .groupBy(sql`group_key`)
    .orderBy(...(groupBy === 'store' ? [asc(stores.name), asc(stores.id)] : [sql`group_key`]))
}

/** R5: hàng bán nhiều tiền nhất sau khi trừ hàng trả; hàng bị trả hết hoặc trả nhiều hơn bán thì bỏ. */
export function topProductsQuery(db: Database, filter: SalesReportFilter) {
  const quantity = sql<number>`sum(${signed(sql`${invoiceItems.quantity}`)})`
  const amount = sql<number>`sum(${signed(sql`${invoiceItems.lineTotal}`)})`
  return db
    .select({
      id: products.id,
      code: products.code,
      name: products.name,
      unit: products.unit,
      isActive: products.isActive,
      quantity: quantity.as('net_quantity'),
      amount: amount.as('net_amount'),
    })
    .from(stores)
    .crossJoin(invoices)
    .crossJoin(invoiceItems)
    .crossJoin(products)
    .where(
      and(
        documentsIn(filter),
        eq(invoiceItems.invoiceId, invoices.id),
        eq(products.id, invoiceItems.productId),
      ),
    )
    .groupBy(products.id)
    .having(sql`${quantity} > 0`)
    .orderBy(desc(amount), desc(quantity), asc(products.id))
    .limit(TOP_PRODUCTS_LIMIT)
}
