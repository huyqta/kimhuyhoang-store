import { type CancelDocInput, type CancelledDoc, DomainError, ErrorCode } from '@kimhuyhoang/shared'
import { and, eq, sql } from 'drizzle-orm'
import { runBatch, type Statements } from '../../db/batch'
import { inventoryDocs, stockMovements } from '../../db/schema/inventory'
import { buildAuditLog } from '../audit'
import type { Actor, ServiceDeps } from '../deps'
import { buildStockMovements } from '../stock'
import { workingStore } from './rows'

/**
 * R5: huỷ phiếu kho đã hoàn thành. Một batch (R2): DONE → CANCELLED (trigger chỉ cho đúng bước này,
 * huỷ lần hai bị huỷ cả batch) → audit kèm lý do → bút toán đảo của từng dòng sổ kho (R1). Đảo làm
 * tồn âm thì trigger R3 huỷ cả batch. Nội dung phiếu DONE không đổi nên đọc sổ trước batch là đúng.
 * Giá vốn bình quân (R6) không được tính ngược.
 */
export async function cancelInventoryDoc(
  deps: ServiceDeps,
  actor: Actor,
  id: string,
  input: CancelDocInput,
): Promise<CancelledDoc> {
  const storeId = workingStore(actor)
  const { db, newId } = deps
  const doc = await db
    .select({ id: inventoryDocs.id, docNo: inventoryDocs.docNo, status: inventoryDocs.status })
    .from(inventoryDocs)
    .where(and(eq(inventoryDocs.id, id), eq(inventoryDocs.storeId, storeId)))
    .get()
  if (!doc) throw notFound()
  if (doc.status === 'CANCELLED') {
    throw new DomainError(ErrorCode.DocumentCompleted, 'Phiếu đã huỷ trước đó')
  }
  if (doc.status !== 'DONE') {
    throw new DomainError(ErrorCode.ValidationError, 'Chỉ huỷ được phiếu đã hoàn thành')
  }

  const original = await db
    .select({
      productId: stockMovements.productId,
      warehouseId: stockMovements.warehouseId,
      quantityChange: stockMovements.quantityChange,
    })
    .from(stockMovements)
    .where(and(eq(stockMovements.refType, 'INVENTORY_DOC'), eq(stockMovements.refId, id)))
    .orderBy(sql`stock_movements.rowid DESC`)
  if (original.length === 0) {
    throw new DomainError(ErrorCode.InternalError, 'Phiếu hoàn thành nhưng không có dòng sổ kho')
  }
  const now = deps.now()

  // Cố ý không lọc `status = 'DONE'` trong WHERE: lọc thì huỷ lần hai thành câu lệnh 0 dòng và bút toán
  // đảo phía sau vẫn chạy. Để trigger R5 huỷ cả batch khi phiếu không còn DONE (hai request cùng lúc).
  const statements: Statements = [
    db
      .update(inventoryDocs)
      .set({ status: 'CANCELLED', cancelledBy: actor.userId, cancelledAt: now })
      .where(eq(inventoryDocs.id, id)),
    buildAuditLog(deps, actor, {
      action: 'inventory-doc.cancel',
      entity: 'inventory_doc',
      entityId: id,
      reason: input.reason,
      payload: { docNo: doc.docNo },
    }),
    ...buildStockMovements(db, {
      lines: original.map((line) => ({ ...line, quantityChange: -line.quantityChange })),
      refType: 'INVENTORY_DOC',
      refId: id,
      createdBy: actor.userId,
      now,
      newId,
    }),
  ]
  await runBatch(db, statements)
  return { id, docNo: doc.docNo, status: 'CANCELLED', cancelledAt: now }
}

const notFound = () => new DomainError(ErrorCode.NotFound, 'Không tìm thấy phiếu')
