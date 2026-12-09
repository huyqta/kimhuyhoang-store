import { type CreateExportDocInput, DomainError, ErrorCode, type ExportDoc } from '@kimhuyhoang/shared'
import { eq, sql } from 'drizzle-orm'
import { FOREIGN_KEY_FAILED, runBatchOnce, type Statements } from '../../db/batch'
import { inventoryDocItems, inventoryDocs } from '../../db/schema/inventory'
import type { Actor, ServiceDeps } from '../deps'
import { buildDocNumber } from '../doc-numbers'
import { buildStockMovements } from '../stock'
import { exportDocNotFound, readExportDoc } from './export-read'
import { assertWarehouseEligible, workingStore } from './rows'

const productNotFound = () => new DomainError(ErrorCode.NotFound, 'Không tìm thấy hàng hoá')

/**
 * F4: phiếu xuất hoàn thành ngay khi lưu. Một batch (R2): số phiếu (R8) → phiếu nháp → dòng hàng
 * → DONE (trigger R5 khoá dòng hàng) → sổ kho (R1). Vượt tồn thì trigger R3 trên `stock` huỷ cả
 * batch, kiểm tra nằm trong SQL nên hai người xuất cùng lúc vẫn đúng (R4).
 */
export async function createExportDoc(
  deps: ServiceDeps,
  actor: Actor,
  input: CreateExportDocInput,
): Promise<{ doc: ExportDoc; replayed: boolean }> {
  const storeId = workingStore(actor)
  await assertWarehouseEligible(deps.db, storeId, input.warehouseId)
  const { db, newId } = deps
  const now = deps.now()
  const { increment, docNo } = buildDocNumber(db, storeId, 'PX')
  const itemsJson = JSON.stringify(input.items.map((item) => ({ id: newId(), ...item })))

  const statements: Statements = [
    increment,
    db.insert(inventoryDocs).values({
      id: input.id,
      docNo,
      storeId,
      type: 'EXPORT',
      reason: input.reason,
      warehouseId: input.warehouseId,
      // Trigger R5 chỉ cho thêm dòng hàng vào phiếu nháp, nên tạo nháp rồi chuyển DONE trong batch.
      status: 'DRAFT',
      note: input.note || null,
      createdBy: actor.userId,
      createdAt: now,
    }),
    db.insert(inventoryDocItems).select(
      // `insert().select(sql)` ghi theo thứ tự cột khai báo trong schema; đơn giá lấy mặc định 0.
      sql`SELECT value ->> 'id', ${input.id}, value ->> 'productId', value ->> 'quantity', 0
        FROM json_each(${itemsJson})`,
    ),
    db.update(inventoryDocs).set({ status: 'DONE' }).where(eq(inventoryDocs.id, input.id)),
    ...buildStockMovements(db, {
      lines: input.items.map(({ productId, quantity }) => ({
        productId,
        warehouseId: input.warehouseId,
        quantityChange: -quantity,
      })),
      refType: 'INVENTORY_DOC',
      refId: input.id,
      createdBy: actor.userId,
      now,
      newId,
    }),
  ]

  const result = await runBatchOnce(db, statements, {
    idTable: inventoryDocs,
    load: () => readExportDoc(db, storeId, input.id),
    constraints: { [FOREIGN_KEY_FAILED]: productNotFound },
  })
  if (result.replayed) return { doc: result.existing, replayed: true }
  const doc = await readExportDoc(db, storeId, input.id)
  if (!doc) throw exportDocNotFound()
  return { doc, replayed: false }
}
