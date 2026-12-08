import { and, eq, type SQL, sql } from 'drizzle-orm'
import { products } from '../schema/catalog'

/**
 * Từ khoá đã bỏ dấu → biểu thức FTS5: mỗi từ khớp đầu chữ, phải có đủ mọi từ. Bọc nháy kép để
 * cú pháp FTS5 người dùng gõ vào chỉ là chữ. `null` khi không còn chữ hay số nào để tìm.
 */
export function toFtsMatch(text: string): string | null {
  // Tách cả ký tự điều khiển: FTS5 cắt chuỗi tại NUL và báo lỗi thiếu nháy.
  const words = text.split(/[\s\p{Cc}]+/u).filter((word) => /[\p{L}\p{N}]/u.test(word))
  return words.length > 0 ? words.map((word) => `"${word.replaceAll('"', '""')}"*`).join(' ') : null
}

export interface ProductFilter {
  /** Kết quả của `toFtsMatch`; `null` thì không hàng nào khớp. */
  match?: string | null | undefined
  /** Gồm cả các nhóm con. */
  categoryId?: string | undefined
  isActive?: boolean | undefined
  /** Có mặt: chỉ hàng dưới tồn tối thiểu, tính các kho của `storeId` hoặc mọi kho. */
  lowStock?: { storeId?: string } | undefined
  /** Dòng cuối của trang trước. */
  after?: { nameUnaccent: string; id: string } | undefined
}

// Tên bảng viết thẳng trong subquery: Drizzle bỏ tiền tố bảng nên `id` sẽ khớp nhầm bảng trong.
const matches = (match: string | null): SQL =>
  match === null
    ? sql`false`
    : sql`products.rowid IN (SELECT rowid FROM products_fts WHERE products_fts MATCH ${match})`

const inCategory = (categoryId: string): SQL => sql`products.category_id IN (
  WITH RECURSIVE subtree(id) AS (
    VALUES (${categoryId})
    UNION
    SELECT c.id FROM categories AS c JOIN subtree AS s ON c.parent_id = s.id
  )
  SELECT id FROM subtree)`

const belowMinStock = (storeId: string | undefined): SQL => {
  const ofStore = storeId
    ? sql`AND s.warehouse_id IN (SELECT w.id FROM warehouses AS w WHERE w.store_id = ${storeId})`
    : sql``
  return sql`coalesce((SELECT sum(s.quantity) FROM stock AS s
    WHERE s.product_id = products.id ${ofStore}), 0) < products.min_stock`
}

/** Điều kiện và thứ tự của một trang hàng hoá, sắp theo (tên bỏ dấu, id). */
export function productListClauses({ match, categoryId, isActive, lowStock, after }: ProductFilter) {
  // Đang tìm hoặc lọc nhóm thì tập khớp thường nhỏ: dấu `+` bỏ index tên để SQLite đi từ tập đó,
  // thay vì dò lần lượt cả danh mục theo tên.
  const narrowed = match !== undefined || categoryId !== undefined
  const byName = narrowed ? sql`+${products.nameUnaccent}` : sql`${products.nameUnaccent}`

  return {
    where: and(
      match === undefined ? undefined : matches(match),
      categoryId === undefined ? undefined : inCategory(categoryId),
      isActive === undefined ? undefined : eq(products.isActive, isActive),
      lowStock && belowMinStock(lowStock.storeId),
      after && sql`(${byName}, ${products.id}) > (${after.nameUnaccent}, ${after.id})`,
    ),
    orderBy: [byName, sql`${products.id}`] as const,
  }
}
