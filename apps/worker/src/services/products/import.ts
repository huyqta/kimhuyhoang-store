import {
  ErrorCode,
  normalizeVietnamese,
  type ProductImportInput,
  type ProductImportResult,
} from '@kimhuyhoang/shared'
import { type SQL, sql } from 'drizzle-orm'
import { runBatch } from '../../db/batch'
import { products } from '../../db/schema/catalog'
import { buildAuditLog } from '../audit'
import { nextCode } from '../code-numbers'
import type { Actor, ServiceDeps } from '../deps'

// D1 giới hạn 100 tham số mỗi câu và 50 câu mỗi request, nên cả lô đi vào bằng một tham số JSON.
const jsonRows = (json: string) => sql`json_each(${json}) AS r`
const field = (name: string) => sql.raw(`r.value ->> '${name}'`)

/**
 * R4: dòng trùng id, mã hoặc mã vạch bị `ON CONFLICT DO NOTHING` bỏ qua, ràng buộc quyết định
 * chứ không phải một lần đọc trước. Nhóm hàng đã xoá thì lọc ngay trong câu ghi.
 */
function buildInsert({ db }: ServiceDeps, at: number, json: string, code: SQL, hasTypedCode: boolean) {
  // `insert().select(sql)` ghi theo thứ tự cột khai báo trong schema.
  return db
    .insert(products)
    .select(
      sql`SELECT ${field('id')}, ${code}, nullif(${field('barcode')}, ''), ${field('name')},
          ${field('nameUnaccent')}, ${field('categoryId')}, ${field('unit')}, ${field('salePrice')},
          ${field('costPrice')}, ${field('minStock')}, NULL, ${field('note')}, 1, ${at}, ${at}
        FROM ${jsonRows(json)}
        WHERE (${field('code')} <> '') = ${hasTypedCode ? 1 : 0}
          AND (${field('categoryId')} IS NULL
            OR EXISTS (SELECT 1 FROM categories AS c WHERE c.id = ${field('categoryId')}))`,
    )
    .onConflictDoNothing()
    .returning({ id: products.id })
}

/** Chỉ đọc để chọn thông báo: câu ghi đã quyết định bỏ những dòng này. */
async function explain({ db }: ServiceDeps, json: string): Promise<ProductImportResult['failed']> {
  const rows = await db.all<{ id: string; saved: number; codeTaken: number; barcodeTaken: number }>(
    sql`SELECT ${field('id')} AS id,
        EXISTS (SELECT 1 FROM products AS p WHERE p.id = ${field('id')}) AS saved,
        EXISTS (SELECT 1 FROM products AS p WHERE p.code = ${field('code')}) AS codeTaken,
        EXISTS (SELECT 1 FROM products AS p WHERE p.barcode = ${field('barcode')}) AS barcodeTaken
      FROM ${jsonRows(json)} ORDER BY r.key`,
  )
  return rows
    .filter((row) => !row.saved)
    .map(({ id, codeTaken, barcodeTaken }) => {
      if (codeTaken) return { id, reason: ErrorCode.DuplicateProductCode }
      return { id, reason: barcodeTaken ? ErrorCode.DuplicateBarcode : ErrorCode.NotFound }
    })
}

/** Một lô là một batch (R2); gửi lại lô đã lưu không đổi gì (R13). */
export async function importProducts(
  deps: ServiceDeps,
  actor: Actor,
  { rows }: ProductImportInput,
): Promise<ProductImportResult> {
  const json = JSON.stringify(rows.map((row) => ({ ...row, nameUnaccent: normalizeVietnamese(row.name) })))
  const ids = rows.map((row) => row.id)
  const entry = {
    action: 'product.import',
    entity: 'product',
    entityId: ids[0] ?? '',
    payload: { requestedIds: ids },
  }
  // Một mốc duy nhất cho cả lô: câu audit nhận ra dòng vừa thêm bằng đúng giá trị này.
  const at = deps.now()
  // Lô gửi lại không thêm dòng nào thì không ghi audit.
  const insertedSome = sql`EXISTS (SELECT 1 FROM products AS p
    WHERE p.created_at = ${at} AND p.id IN (SELECT value ->> 'id' FROM json_each(${json})))`

  const [typed, generated] = await runBatch(deps.db, [
    // Mã gõ tay ghi trước, để mã tự sinh đếm tiếp sau chúng.
    buildInsert(deps, at, json, field('code'), true),
    buildInsert(deps, at, json, nextCode('SP', sql`row_number() OVER (ORDER BY r.key)`), false),
    buildAuditLog(deps, actor, entry, insertedSome),
  ])

  const allInserted = typed.length + generated.length === rows.length
  return { failed: allInserted ? [] : await explain(deps, json) }
}
