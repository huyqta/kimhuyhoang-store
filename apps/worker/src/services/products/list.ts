import {
  DomainError,
  ErrorCode,
  normalizeVietnamese,
  type Product,
  type ProductList,
  type ProductQuery,
} from '@kimhuyhoang/shared'
import { eq } from 'drizzle-orm'
import { productListClauses, toFtsMatch } from '../../db/queries/product-list'
import { products } from '../../db/schema/catalog'
import { decodeIdCursor, toPage } from '../../lib/cursor'
import type { Actor, ServiceDeps } from '../deps'
import { columnsFor, productNotFound } from './rows'

/** R12: nhân viên chỉ tính tồn của cửa hàng đang làm việc; Admin tính mọi kho. */
function lowStockScope({ role, currentStoreId }: Actor) {
  if (role === 'ADMIN') return {}
  if (!currentStoreId) throw new DomainError(ErrorCode.Forbidden, 'Hãy chọn cửa hàng trước')
  return { storeId: currentStoreId }
}

/** Con trỏ chỉ giữ id (tên có thể dài hơn giới hạn của cursor) nên đọc lại tên của dòng đó. */
async function rowAfter({ db }: ServiceDeps, cursor: string) {
  const row = await db
    .select({ id: products.id, nameUnaccent: products.nameUnaccent })
    .from(products)
    .where(eq(products.id, decodeIdCursor(cursor)))
    .get()
  if (!row) throw new DomainError(ErrorCode.ValidationError, 'Danh sách đã thay đổi, hãy tải lại')
  return row
}

export async function listProducts(
  deps: ServiceDeps,
  actor: Actor,
  { limit, cursor, q, categoryId, status, lowStock }: ProductQuery,
): Promise<ProductList> {
  const filter = {
    match: q ? toFtsMatch(normalizeVietnamese(q)) : undefined,
    categoryId,
    isActive: status === 'all' ? undefined : status === 'active',
    lowStock: lowStock === 'true' ? lowStockScope(actor) : undefined,
    after: cursor ? await rowAfter(deps, cursor) : undefined,
  }
  const { where, orderBy } = productListClauses(filter)
  const rows = await deps.db
    .select(columnsFor(actor))
    .from(products)
    .where(where)
    .orderBy(...orderBy)
    .limit(limit + 1)
  return toPage(rows, limit, (row) => ({ id: row.id }))
}

export async function getProduct({ db }: ServiceDeps, actor: Actor, id: string): Promise<Product> {
  const product = await db.select(columnsFor(actor)).from(products).where(eq(products.id, id)).get()
  if (!product) throw productNotFound()
  return product
}
