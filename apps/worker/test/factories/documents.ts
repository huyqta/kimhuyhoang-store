import { newUuid } from '@kimhuyhoang/shared'
import { env } from 'cloudflare:workers'
import { sqliteTable, text } from 'drizzle-orm/sqlite-core'
import { runBatch } from '../../src/db/batch'
import { buildDocNumber, type DocType } from '../../src/services/doc-numbers'
import { db } from './catalog'

// Chưa có bảng chứng từ thật; bảng này đóng vai chứng từ trong batch.
const testDocs = sqliteTable('test_docs', {
  id: text('id').primaryKey(),
  docNo: text('doc_no').notNull().unique(),
})

export const createTestDocsTable = () =>
  env.DB.exec('CREATE TABLE test_docs (id TEXT PRIMARY KEY, doc_no TEXT NOT NULL UNIQUE)')

/** Lưu một chứng từ đúng cách service thật sẽ làm: tăng bộ đếm và dùng số trong cùng batch. */
export async function saveTestDoc(storeId: string, type: DocType, id = newUuid()) {
  const { increment, docNo } = buildDocNumber(db, storeId, type)
  const [, rows] = await runBatch(db, [
    increment,
    db.insert(testDocs).values({ id, docNo }).returning({ docNo: testDocs.docNo }),
  ])
  return rows[0]?.docNo
}

/** Số dòng D1 đọc khi chạy câu truy vấn, dùng cho test hiệu năng (ADR 0008). */
export async function rowsRead({ sql, params }: { sql: string; params: unknown[] }): Promise<number> {
  const { meta } = await env.DB.prepare(sql)
    .bind(...params)
    .all()
  return meta.rows_read
}
