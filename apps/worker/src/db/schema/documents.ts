import { index, integer, primaryKey, sqliteTable, text } from 'drizzle-orm/sqlite-core'
import { isNonNegativeInteger } from './checks'
import { stores } from './stores'
import { users } from './users'

/** Bộ đếm số chứng từ theo cửa hàng và loại (R8). */
export const docCounters = sqliteTable(
  'doc_counters',
  {
    storeId: text('store_id')
      .notNull()
      .references(() => stores.id),
    docType: text('doc_type').notNull(),
    lastNo: integer('last_no').notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.storeId, table.docType] }),
    isNonNegativeInteger('doc_counters_last_no_valid', table.lastNo),
  ],
)

/**
 * Số lớn nhất từng xuất hiện trong mã khách (`KH`) và mã hàng (`SP`), để xoá bản ghi không trả
 * lại mã. Chỉ trigger trên `customers`, `products` ghi vào đây.
 */
export const codeCounters = sqliteTable(
  'code_counters',
  {
    prefix: text('prefix').primaryKey(),
    lastNo: integer('last_no').notNull(),
  },
  (table) => [isNonNegativeInteger('code_counters_last_no_valid', table.lastNo)],
)

/** Dấu vết cho huỷ, điều chỉnh, thay đổi quyền. */
export const auditLogs = sqliteTable(
  'audit_logs',
  {
    id: text('id').primaryKey(),
    actorId: text('actor_id')
      .notNull()
      .references(() => users.id),
    action: text('action').notNull(),
    entity: text('entity').notNull(),
    entityId: text('entity_id').notNull(),
    reason: text('reason'),
    payload: text('payload'),
    createdAt: integer('created_at').notNull(),
  },
  // Đọc dấu vết của một đối tượng, ví dụ lý do huỷ phiếu (R5).
  (table) => [index('audit_logs_entity_idx').on(table.entity, table.entityId)],
)
