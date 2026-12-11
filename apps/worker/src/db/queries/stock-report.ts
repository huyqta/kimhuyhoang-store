import { and, asc, count, eq, gt, inArray, ne, sql } from 'drizzle-orm'
import type { Database } from '../client'
import { products } from '../schema/catalog'
import { stock } from '../schema/stock'
import { warehouses } from '../schema/stores'
import { belowMinStock, inCategory, type StockScope } from './product-list'

export interface StockReportFilter extends StockScope {
  /** Gồm cả các nhóm con. */
  categoryId?: string | undefined
}

/**
 * Nối `stock` với kho. Dấu `+` không cho SQLite đi từ index theo kho: khi lọc một kho, index đó buộc
 * đọc hết tồn của kho rồi sắp lại ở mỗi trang, còn đi theo khoá chính thì dừng khi đủ trang.
 */
export const stockWarehouse = sql`${warehouses.id} = +${stock.warehouseId}`

/** Kho nằm trong phạm vi; `undefined` là mọi kho. */
export const warehousesIn = ({ storeId, warehouseId }: StockScope) =>
  and(
    storeId ? eq(warehouses.storeId, storeId) : undefined,
    warehouseId ? eq(warehouses.id, warehouseId) : undefined,
  )

/** Các dòng tồn khác 0 của những hàng đưa vào, kèm tên kho. */
export const stockOfProductsQuery = (db: Database, productIds: string[]) =>
  db
    .select({ productId: stock.productId, warehouseName: warehouses.name, quantity: stock.quantity })
    .from(stock)
    .innerJoin(warehouses, stockWarehouse)
    .where(and(inArray(stock.productId, productIds), ne(stock.quantity, 0)))
    .orderBy(asc(stock.productId), asc(warehouses.name))

/**
 * Các dòng tồn khác 0, đi theo khoá chính (hàng, kho) của `stock`. Dùng cùng join `products` và
 * `warehouses`.
 */
export function stockLineClauses(
  { categoryId, ...scope }: StockReportFilter,
  after?: { productId: string; warehouseId: string },
) {
  return {
    where: and(
      ne(stock.quantity, 0),
      warehousesIn(scope),
      categoryId === undefined ? undefined : inCategory(categoryId),
      after && sql`(${stock.productId}, ${stock.warehouseId}) > (${after.productId}, ${after.warehouseId})`,
    ),
    orderBy: [stock.productId, stock.warehouseId] as const,
  }
}

/**
 * R9: tổng giá trị tồn, làm tròn half-up theo độ lớn ở từng dòng bằng phép chia số nguyên. Số viết
 * thẳng trong SQL vì D1 gắn tham số số thành REAL.
 */
export const stockValueSum = sql<number>`coalesce(sum(
  (CASE WHEN ${stock.quantity} < 0 THEN -1 ELSE 1 END)
  * ((${products.costPrice} * abs(${stock.quantity}) + 500) / 1000)), 0)`

/** Hàng đang kinh doanh (R10) có tổng tồn trong phạm vi thấp hơn tồn tối thiểu, đi theo id. */
export function lowStockClauses({ categoryId, ...scope }: StockReportFilter, afterId?: string) {
  return {
    where: and(
      eq(products.isActive, true),
      categoryId === undefined ? undefined : inCategory(categoryId),
      belowMinStock(scope),
      afterId === undefined ? undefined : gt(products.id, afterId),
    ),
    orderBy: [products.id] as const,
  }
}

/** Số hàng sắp hết trong phạm vi. */
export const lowStockCountQuery = (db: Database, filter: StockReportFilter) =>
  db.select({ total: count() }).from(products).where(lowStockClauses(filter).where)
