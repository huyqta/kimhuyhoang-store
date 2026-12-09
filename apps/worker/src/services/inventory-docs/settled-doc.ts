import { DomainError, ErrorCode } from '@kimhuyhoang/shared'
import { eq, sql } from 'drizzle-orm'
import { FOREIGN_KEY_FAILED, runBatchOnce, type Statements } from '../../db/batch'
import { inventoryDocItems, inventoryDocs } from '../../db/schema/inventory'
import type { Actor, ServiceDeps } from '../deps'
import { buildDocNumber, type DocType } from '../doc-numbers'
import { buildStockMovements, type StockLine } from '../stock'

const productNotFound = () => new DomainError(ErrorCode.NotFound, 'Không tìm thấy hàng hoá')

interface SettledDocInput<D> {
  storeId: string
  /** ID do trình duyệt sinh (R13). */
  id: string
  type: 'EXPORT' | 'TRANSFER'
  docType: Extract<DocType, 'PX' | 'CK'>
  /** Cột riêng của loại phiếu: lý do (xuất) hoặc kho nhận (chuyển). */
  fields: Partial<Pick<typeof inventoryDocs.$inferInsert, 'reason' | 'toWarehouseId'>>
  warehouseId: string
  note: string
  items: { productId: string; quantity: number }[]
  /** Biến động tồn của phiếu, theo thứ tự ghi sổ. */
  movements: StockLine[]
  read: (id: string) => Promise<D | undefined>
  notFound: () => DomainError
}

/**
 * Phiếu kho hoàn thành ngay khi lưu (xuất, chuyển). Một batch (R2): số phiếu (R8) → phiếu nháp →
 * dòng hàng → DONE (trigger R5 khoá dòng hàng) → sổ kho (R1). Vượt tồn thì trigger R3 huỷ cả
 * batch; kiểm tra nằm trong SQL nên hai người ghi cùng lúc vẫn đúng (R4). Gửi lại cùng ID thì
 * trả phiếu đã lưu (R13).
 */
export async function saveSettledDoc<D>(
  deps: ServiceDeps,
  actor: Actor,
  input: SettledDocInput<D>,
): Promise<{ doc: D; replayed: boolean }> {
  const { db, newId } = deps
  const now = deps.now()
  const { increment, docNo } = buildDocNumber(db, input.storeId, input.docType)
  const itemsJson = JSON.stringify(input.items.map((item) => ({ id: newId(), ...item })))

  const statements: Statements = [
    increment,
    db.insert(inventoryDocs).values({
      id: input.id,
      docNo,
      storeId: input.storeId,
      type: input.type,
      ...input.fields,
      warehouseId: input.warehouseId,
      // Trigger R5 chỉ cho thêm dòng hàng vào phiếu nháp, nên tạo nháp rồi chuyển DONE trong batch.
      status: 'DRAFT',
      note: input.note || null,
      createdBy: actor.userId,
      createdAt: now,
    }),
    db.insert(inventoryDocItems).select(
      // `insert().select(sql)` ghi theo thứ tự cột khai báo trong schema; đơn giá luôn 0.
      sql`SELECT value ->> 'id', ${input.id}, value ->> 'productId', value ->> 'quantity', 0
        FROM json_each(${itemsJson})`,
    ),
    db.update(inventoryDocs).set({ status: 'DONE' }).where(eq(inventoryDocs.id, input.id)),
    ...buildStockMovements(db, {
      lines: input.movements,
      refType: 'INVENTORY_DOC',
      refId: input.id,
      createdBy: actor.userId,
      now,
      newId,
    }),
  ]

  const result = await runBatchOnce(db, statements, {
    idTable: inventoryDocs,
    load: () => input.read(input.id),
    constraints: { [FOREIGN_KEY_FAILED]: productNotFound },
  })
  if (result.replayed) return { doc: result.existing, replayed: true }
  const doc = await input.read(input.id)
  if (!doc) throw input.notFound()
  return { doc, replayed: false }
}
