import { DomainError, ErrorCode, type ImportDocContent } from '@kimhuyhoang/shared'
import { and, asc, eq, sql } from 'drizzle-orm'
import type { Database } from '../../db/client'
import { products } from '../../db/schema/catalog'
import { inventoryDocItems, inventoryDocs } from '../../db/schema/inventory'

/**
 * F3: trigger đã huỷ batch vì có hàng khai tồn đầu kỳ rồi; đọc lại **chỉ để** nói hàng nào, ở phiếu
 * nào, cho người dùng biết bỏ dòng nào. Lỗi khác ném lại nguyên vẹn.
 */
export const explainOpeningStockRefusal =
  (db: Database, { warehouseId, items }: ImportDocContent) =>
  async (error: unknown): Promise<never> => {
    if (!(error instanceof DomainError) || error.code !== ErrorCode.OpeningStockExists) throw error
    const declared = await db
      .select({ productCode: products.code, docNo: inventoryDocs.docNo })
      .from(inventoryDocItems)
      .innerJoin(inventoryDocs, eq(inventoryDocs.id, inventoryDocItems.docId))
      .innerJoin(products, eq(products.id, inventoryDocItems.productId))
      .where(
        and(
          eq(inventoryDocs.status, 'DONE'),
          eq(inventoryDocs.reason, 'OPENING_STOCK'),
          eq(inventoryDocs.warehouseId, warehouseId),
          sql`${inventoryDocItems.productId} IN (SELECT value ->> 'productId' FROM json_each(${JSON.stringify(items)}))`,
        ),
      )
      .orderBy(asc(products.code))
    // Phiếu cũ vừa bị huỷ giữa hai lần đọc: giữ thông báo chung.
    if (declared.length === 0) throw error
    const list = declared.map(({ productCode, docNo }) => `${productCode} (${docNo})`).join(', ')
    throw new DomainError(
      error.code,
      `Đã khai tồn đầu kỳ ở kho này: ${list}. Muốn khai lại thì huỷ phiếu cũ trước.`,
      declared,
    )
  }
