import { sql } from 'drizzle-orm'
import { check, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core'

/** Bảng kỹ thuật để kiểm tra đường đọc/ghi D1; không chứa dữ liệu nghiệp vụ. */
export const systemChecks = sqliteTable(
  'system_checks',
  {
    name: text('name').primaryKey(),
    count: integer('count').notNull(),
    checkedAt: integer('checked_at').notNull(),
  },
  // Tên cột không kèm tên bảng: khi drizzle-kit tạo lại bảng (`__new_*` rồi RENAME),
  // CHECK có tiền tố bảng làm migration lỗi.
  (table) => [check('system_checks_count_positive', sql`${sql.identifier(table.count.name)} > 0`)],
)
