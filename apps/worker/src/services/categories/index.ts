import {
  type Category,
  type CategoryInput,
  type CategoryList,
  DomainError,
  ErrorCode,
  type PageQuery,
  type UpdateCategoryInput,
} from '@kimhuyhoang/shared'
import { and, asc, eq, gt, type SQL, sql } from 'drizzle-orm'
import { FOREIGN_KEY_FAILED, runBatch } from '../../db/batch'
import { categories } from '../../db/schema/catalog'
import { decodeIdCursor, toPage } from '../../lib/cursor'
import type { ServiceDeps } from '../deps'

// Nhóm hàng dùng chung toàn chuỗi nên service không nhận `actor`; dữ liệu theo cửa hàng thì bắt buộc (R12).
const columns = { id: categories.id, name: categories.name, parentId: categories.parentId }

const toName = (name: string) => ({ name, nameKey: name.toLowerCase() })

const notFound = () => new DomainError(ErrorCode.NotFound, 'Không tìm thấy nhóm hàng')

// Ràng buộc trong DB quyết định (R4); ở đây chỉ đổi thành lỗi nghiệp vụ.
const SAVE_ERRORS = {
  'categories.name_key': () =>
    new DomainError(ErrorCode.DuplicateCategoryName, 'Đã có nhóm cùng tên trong nhóm cha này'),
  // Khoá ngoại duy nhất của một lần ghi nhóm là nhóm cha.
  [FOREIGN_KEY_FAILED]: () => new DomainError(ErrorCode.NotFound, 'Không tìm thấy nhóm cha'),
}

/** Đúng khi `parentId` không phải nhóm `id` hay con cháu của nó. */
const keepsTree = (id: string, parentId: string): SQL => sql`${id} NOT IN (
  WITH RECURSIVE ancestors(id) AS (
    VALUES (${parentId})
    UNION
    SELECT c.parent_id FROM categories AS c JOIN ancestors AS a ON c.id = a.id
  )
  SELECT id FROM ancestors WHERE id IS NOT NULL)`

export async function listCategories(
  { db }: ServiceDeps,
  { limit, cursor }: PageQuery,
): Promise<CategoryList> {
  const rows = await db
    .select(columns)
    .from(categories)
    .where(cursor ? gt(categories.id, decodeIdCursor(cursor)) : undefined)
    .orderBy(asc(categories.id))
    .limit(limit + 1)
  return toPage(rows, limit, (row) => ({ id: row.id }))
}

export async function createCategory(
  { db, newId }: ServiceDeps,
  { name, parentId }: CategoryInput,
): Promise<Category> {
  const category = { id: newId(), name, parentId }
  const insert = db.insert(categories).values({ ...category, ...toName(name) })
  await runBatch(db, [insert], SAVE_ERRORS)
  return category
}

export async function updateCategory(
  { db }: ServiceDeps,
  id: string,
  { name, parentId }: UpdateCategoryInput,
): Promise<Category> {
  const values = {
    ...(name !== undefined && toName(name)),
    ...(parentId !== undefined && { parentId }),
  }
  const update = db
    .update(categories)
    .set(values)
    .where(and(eq(categories.id, id), parentId ? keepsTree(id, parentId) : undefined))
    .returning(columns)
  const [[updated]] = await runBatch(db, [update], SAVE_ERRORS)
  if (updated) return updated

  // Chỉ đọc để chọn thông báo: câu ghi ở trên đã quyết định không đổi gì.
  const exists = await db.select(columns).from(categories).where(eq(categories.id, id)).get()
  if (!exists) throw notFound()
  throw new DomainError(ErrorCode.CategoryCycle, 'Không thể chuyển nhóm vào chính nó hoặc nhóm con của nó')
}

export async function deleteCategory({ db }: ServiceDeps, id: string): Promise<void> {
  const remove = db.delete(categories).where(eq(categories.id, id)).returning({ id: categories.id })
  const [deleted] = await runBatch(db, [remove], {
    // Nhóm con và hàng hoá trỏ tới nhóm này bằng khoá ngoại.
    [FOREIGN_KEY_FAILED]: () =>
      new DomainError(ErrorCode.CategoryInUse, 'Nhóm còn nhóm con hoặc hàng hoá nên không xoá được'),
  })
  if (deleted.length === 0) throw notFound()
}
