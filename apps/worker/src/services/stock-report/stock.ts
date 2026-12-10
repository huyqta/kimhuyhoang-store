import {
  DomainError,
  ErrorCode,
  lineAmount,
  type StockReport,
  type StockReportQuery,
} from '@kimhuyhoang/shared'
import { eq } from 'drizzle-orm'
import { stockLineClauses, stockWarehouse } from '../../db/queries/stock-report'
import { products } from '../../db/schema/catalog'
import { stock } from '../../db/schema/stock'
import { stores, warehouses } from '../../db/schema/stores'
import { decodeIdCursor, toPage } from '../../lib/cursor'
import type { Actor, ServiceDeps } from '../deps'
import { filterFor } from './scope'

const userColumns = {
  productId: stock.productId,
  code: products.code,
  name: products.name,
  unit: products.unit,
  categoryId: products.categoryId,
  isActive: products.isActive,
  warehouseId: stock.warehouseId,
  warehouseName: warehouses.name,
  storeName: stores.name,
  quantity: stock.quantity,
}

// R12: giá vốn chỉ có trong bộ cột của Admin, không đọc ra rồi mới xoá.
const adminColumns = { ...userColumns, costPrice: products.costPrice }

function keyAfter(cursor: string) {
  const [productId, warehouseId] = decodeIdCursor(cursor).split(':')
  if (!productId || !warehouseId) throw new DomainError(ErrorCode.ValidationError, 'Cursor không hợp lệ')
  return { productId, warehouseId }
}

/** R9: làm tròn theo độ lớn, để tồn âm và tồn dương cùng số lượng cho giá trị đối nhau. */
const valueOf = (costPrice: number, quantity: number) =>
  Math.sign(quantity) * lineAmount(costPrice, Math.abs(quantity))

/** F7: tồn hiện tại theo (hàng, kho), đọc thẳng từ bảng `stock` (R1). */
export async function listStock(
  deps: ServiceDeps,
  actor: Actor,
  query: StockReportQuery,
): Promise<StockReport> {
  const { where, orderBy } = stockLineClauses(
    await filterFor(deps, actor, query),
    query.cursor ? keyAfter(query.cursor) : undefined,
  )
  const rows = await deps.db
    .select(actor.role === 'ADMIN' ? adminColumns : userColumns)
    .from(stock)
    .innerJoin(products, eq(products.id, stock.productId))
    .innerJoin(warehouses, stockWarehouse)
    .leftJoin(stores, eq(stores.id, warehouses.storeId))
    .where(where)
    .orderBy(...orderBy)
    .limit(query.limit + 1)
  const lines = rows.map((row) => ({
    id: `${row.productId}:${row.warehouseId}`,
    ...row,
    // Drizzle không giữ kiểu của cột chỉ có trong một nhánh, nên phải kiểm tra lại.
    ...('costPrice' in row &&
      typeof row.costPrice === 'number' && { stockValue: valueOf(row.costPrice, row.quantity) }),
  }))
  return toPage(lines, query.limit, (line) => ({ id: line.id }))
}
