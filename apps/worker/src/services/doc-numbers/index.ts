import { sql } from 'drizzle-orm'
import type { Database } from '../../db/client'
import { docCounters } from '../../db/schema/documents'

/** Hoá đơn, nhập, xuất, chuyển kho, trả hàng, thu nợ (R8). */
export type DocType = 'HD' | 'PN' | 'PX' | 'CK' | 'TH' | 'PT'

/**
 * Số chứng từ cho một batch (R8). Đặt `increment` **trước** câu insert chứng từ và dùng
 * `docNo` làm giá trị cột số chứng từ trong câu đó: số được tính trong SQL nên hai request
 * không nhận trùng (R4), batch lỗi thì bộ đếm cũng được hoàn tác (R2).
 * `storeId` lấy từ phiên hoặc từ chứng từ gốc, không từ client (R12).
 */
export function buildDocNumber(db: Database, storeId: string, type: DocType) {
  const increment = db
    .insert(docCounters)
    .values({ storeId, docType: type, lastNo: 1 })
    .onConflictDoUpdate({
      target: [docCounters.storeId, docCounters.docType],
      set: { lastNo: sql`${docCounters.lastNo} + 1` },
    })
  // `%06d` chỉ đệm cho đủ 6 chữ số, số lớn hơn không bị cắt.
  const docNo = sql<string>`(
    SELECT c.doc_type || '-' || s.code || '-' || printf('%06d', c.last_no)
    FROM doc_counters AS c JOIN stores AS s ON s.id = c.store_id
    WHERE c.store_id = ${storeId} AND c.doc_type = ${type})`
  return { increment, docNo }
}
