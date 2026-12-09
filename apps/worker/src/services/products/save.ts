import {
  type CreateProductInput,
  DomainError,
  ErrorCode,
  normalizeVietnamese,
  type ProductForAdmin,
  type UpdateProductInput,
} from '@kimhuyhoang/shared'
import { eq, sql } from 'drizzle-orm'
import { FOREIGN_KEY_FAILED, runBatch } from '../../db/batch'
import { products } from '../../db/schema/catalog'
import { buildAuditLog } from '../audit'
import type { Actor, ServiceDeps } from '../deps'
import { adminColumns, productExists, productNotFound } from './rows'

// R4: ràng buộc UNIQUE quyết định; ở đây chỉ đổi thành lỗi nghiệp vụ.
const SAVE_ERRORS = {
  'UNIQUE constraint failed: products.code': () =>
    new DomainError(ErrorCode.DuplicateProductCode, 'Mã hàng này đã được dùng'),
  'UNIQUE constraint failed: products.barcode': () =>
    new DomainError(ErrorCode.DuplicateBarcode, 'Mã vạch này đã được dùng cho hàng khác'),
  // Khoá ngoại duy nhất của một lần ghi hàng là nhóm hàng.
  [FOREIGN_KEY_FAILED]: () => new DomainError(ErrorCode.NotFound, 'Không tìm thấy nhóm hàng'),
}

/** `SP` + số lớn nhất đang có + 1, tính ngay trong câu ghi nên hai request không nhận cùng mã (R4). */
const nextCode = sql`'SP' || printf('%06d', 1 + coalesce((
  SELECT max(CAST(substr(p.code, 3) AS INTEGER)) FROM products AS p
  WHERE p.code >= 'SP' AND p.code < 'SQ' AND length(p.code) <= 17
    AND substr(p.code, 3) NOT GLOB '*[^0-9]*'), 0))`

const toName = (name: string) => ({ name, nameUnaccent: normalizeVietnamese(name) })

export async function createProduct(
  deps: ServiceDeps,
  actor: Actor,
  input: CreateProductInput,
): Promise<ProductForAdmin> {
  const id = deps.newId()
  const now = deps.now()
  const entry = { action: 'product.create', entity: 'product', entityId: id, payload: input }

  const [[created]] = await runBatch(
    deps.db,
    [
      deps.db
        .insert(products)
        .values({
          ...input,
          ...toName(input.name),
          id,
          code: input.code || nextCode,
          barcode: input.barcode || null,
          createdAt: now,
          updatedAt: now,
        })
        .returning(adminColumns(actor)),
      buildAuditLog(deps, actor, entry),
    ],
    SAVE_ERRORS,
  )
  // INSERT không điều kiện: thành công thì chắc chắn có dòng trả về.
  return created as ProductForAdmin
}

export async function updateProduct(
  deps: ServiceDeps,
  actor: Actor,
  id: string,
  input: UpdateProductInput,
): Promise<ProductForAdmin> {
  const { name, barcode, ...rest } = input
  const entry = { action: 'product.update', entity: 'product', entityId: id, payload: input }

  const [, [updated]] = await runBatch(
    deps.db,
    [
      buildAuditLog(deps, actor, entry, productExists(id)),
      deps.db
        .update(products)
        .set({
          ...rest,
          ...(name !== undefined && toName(name)),
          ...(barcode !== undefined && { barcode: barcode || null }),
          updatedAt: deps.now(),
        })
        .where(eq(products.id, id))
        .returning(adminColumns(actor)),
    ],
    SAVE_ERRORS,
  )
  if (!updated) throw productNotFound()
  return updated
}
