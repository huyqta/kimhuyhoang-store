import {
  COSTED_IMPORT_REASONS,
  type CreateImportDocInput,
  DomainError,
  ErrorCode,
  type ImportDoc,
  type ImportDocContent,
  type UpdateImportDocInput,
} from '@kimhuyhoang/shared'
import { eq, sql } from 'drizzle-orm'
import { FOREIGN_KEY_FAILED, runBatch, runBatchOnce, type Statements } from '../../db/batch'
import { inventoryDocItems, inventoryDocs } from '../../db/schema/inventory'
import type { Actor, ServiceDeps } from '../deps'
import { buildDocNumber } from '../doc-numbers'
import { buildStockMovements } from '../stock'
import { buildCostUpdate } from './import-cost'
import { explainOpeningStockRefusal } from './opening-stock'
import { assertWarehouseEligible, docNotFound, readImportDoc, workingStore } from './rows'

const productNotFound = () => new DomainError(ErrorCode.NotFound, 'Không tìm thấy hàng hoá')

/** Cả danh sách dòng đi vào một tham số JSON: số câu lệnh không tăng theo số dòng. */
function buildItems({ db, newId }: ServiceDeps, docId: string, items: ImportDocContent['items']) {
  const json = JSON.stringify(items.map((item) => ({ id: newId(), ...item })))
  return db.insert(inventoryDocItems).select(
    // `insert().select(sql)` ghi theo thứ tự cột khai báo trong schema.
    sql`SELECT value ->> 'id', ${docId}, value ->> 'productId', value ->> 'quantity', value ->> 'unitPrice'
      FROM json_each(${json})`,
  )
}

/**
 * Hoàn thành phiếu: DONE → giá vốn (R6, dùng tồn cũ nên đứng trước) → sổ kho (R1). Câu đổi trạng
 * thái đứng đầu: phiếu đã DONE thì trigger R5 huỷ cả batch nên không có gì bị ghi lần hai.
 */
function buildCompletion(deps: ServiceDeps, actor: Actor, docId: string, content: ImportDocContent) {
  const now = deps.now()
  const costed = COSTED_IMPORT_REASONS.includes(content.reason)
  return [
    deps.db.update(inventoryDocs).set({ status: 'DONE' }).where(eq(inventoryDocs.id, docId)),
    ...(costed ? [buildCostUpdate(deps.db, docId, now)] : []),
    ...buildStockMovements(deps.db, {
      lines: content.items.map(({ productId, quantity }) => ({
        productId,
        warehouseId: content.warehouseId,
        quantityChange: quantity,
      })),
      refType: 'INVENTORY_DOC',
      refId: docId,
      createdBy: actor.userId,
      now,
      newId: deps.newId,
    }),
  ]
}

const constraints = { [FOREIGN_KEY_FAILED]: productNotFound }

export async function createImportDoc(
  deps: ServiceDeps,
  actor: Actor,
  input: CreateImportDocInput,
): Promise<{ doc: ImportDoc; replayed: boolean }> {
  const storeId = workingStore(actor)
  await assertWarehouseEligible(deps.db, storeId, input.warehouseId)
  const { db } = deps
  const { increment, docNo } = buildDocNumber(db, storeId, 'PN')

  const statements: Statements = [
    increment,
    db.insert(inventoryDocs).values({
      id: input.id,
      docNo,
      storeId,
      type: 'IMPORT',
      reason: input.reason,
      warehouseId: input.warehouseId,
      supplierName: input.supplierName || null,
      // Luôn tạo ở dạng nháp: trigger R5 chỉ cho thêm dòng hàng vào phiếu nháp.
      status: 'DRAFT',
      note: input.note || null,
      createdBy: actor.userId,
      createdAt: deps.now(),
    }),
    buildItems(deps, input.id, input.items),
    ...(input.status === 'DONE' ? buildCompletion(deps, actor, input.id, input) : []),
  ]

  const result = await runBatchOnce(db, statements, {
    idTable: inventoryDocs,
    load: () => readImportDoc(db, storeId, input.id),
    constraints,
  }).catch(explainOpeningStockRefusal(db, input))
  if (result.replayed) {
    // Cùng ID nhưng lần này đòi hoàn thành mà bản đã lưu còn nháp (lưu nháp rồi bấm Hoàn thành khi
    // form còn giữ ID): làm tiếp việc hoàn thành thay vì trả về nháp như thể đã xong.
    if (input.status === 'DONE' && result.existing.status === 'DRAFT') {
      return { doc: await updateImportDoc(deps, actor, input.id, input), replayed: false }
    }
    return { doc: result.existing, replayed: true }
  }
  const doc = await readImportDoc(db, storeId, input.id)
  if (!doc) throw docNotFound()
  return { doc, replayed: false }
}

export async function updateImportDoc(
  deps: ServiceDeps,
  actor: Actor,
  id: string,
  input: UpdateImportDocInput,
): Promise<ImportDoc> {
  const storeId = workingStore(actor)
  const { db } = deps
  const current = await readImportDoc(db, storeId, id)
  if (!current) throw docNotFound()
  if (current.status !== 'DRAFT') {
    throw new DomainError(ErrorCode.DocumentCompleted, 'Phiếu đã hoàn thành, không sửa được')
  }
  await assertWarehouseEligible(db, storeId, input.warehouseId)

  // Cửa hàng và loại phiếu không đổi được, nên đọc trước ở trên không thể cũ; chỉ trạng thái có
  // thể đổi giữa chừng, và trigger R5 huỷ batch trong trường hợp đó.
  await runBatch(
    db,
    [
      db
        .update(inventoryDocs)
        .set({
          reason: input.reason,
          warehouseId: input.warehouseId,
          supplierName: input.supplierName || null,
          note: input.note || null,
        })
        .where(eq(inventoryDocs.id, id)),
      db.delete(inventoryDocItems).where(eq(inventoryDocItems.docId, id)),
      buildItems(deps, id, input.items),
      ...(input.status === 'DONE' ? buildCompletion(deps, actor, id, input) : []),
    ],
    constraints,
  ).catch(explainOpeningStockRefusal(db, input))
  const doc = await readImportDoc(db, storeId, id)
  if (!doc) throw docNotFound()
  return doc
}
