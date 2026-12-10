import type { DocSort, StockDocQuery } from '@kimhuyhoang/shared'
import { and, asc, desc, eq, gte, lt, or } from 'drizzle-orm'
import { dayWindow } from '../../lib/date-range'
import { inventoryDocs } from '../schema/inventory'

export interface DocListFilter {
  /** R12: lấy từ phiên. */
  storeId: string
  type?: StockDocQuery['type']
  status?: StockDocQuery['status']
  /** Khớp kho chính hoặc kho đích của phiếu chuyển. */
  warehouseId?: string | undefined
  /** Ngày theo giờ Việt Nam, tính cả hai đầu. */
  from?: string | undefined
  to?: string | undefined
  sort: DocSort
  order: 'asc' | 'desc'
}

const SORT_COLUMNS = { createdAt: inventoryDocs.createdAt, docNo: inventoryDocs.docNo }

/** Điều kiện và thứ tự của danh sách phiếu kho; mỗi cách sắp xếp chạy trên một index (ADR 0008). */
export function docListClauses({ storeId, type, status, warehouseId, sort, order, ...range }: DocListFilter) {
  const { start, end } = dayWindow(range)
  const direction = order === 'asc' ? asc : desc
  return {
    where: and(
      eq(inventoryDocs.storeId, storeId),
      type && eq(inventoryDocs.type, type),
      status && eq(inventoryDocs.status, status),
      warehouseId === undefined
        ? undefined
        : or(eq(inventoryDocs.warehouseId, warehouseId), eq(inventoryDocs.toWarehouseId, warehouseId)),
      start === undefined ? undefined : gte(inventoryDocs.createdAt, start),
      end === undefined ? undefined : lt(inventoryDocs.createdAt, end),
    ),
    // `id` làm khoá phụ để thứ tự giữa các trang ổn định.
    orderBy: [direction(SORT_COLUMNS[sort]), direction(inventoryDocs.id)],
  }
}
