import { sql } from 'drizzle-orm'
import { check, type SQLiteColumn } from 'drizzle-orm/sqlite-core'

// Tên cột không kèm tên bảng: khi drizzle-kit tạo lại bảng (`__new_*` rồi RENAME),
// CHECK có tiền tố bảng làm migration lỗi.
export const bare = (column: SQLiteColumn) => sql.identifier(column.name)

export const isBoolean = (name: string, column: SQLiteColumn) => check(name, sql`${bare(column)} IN (0, 1)`)

// R9: SQLite vẫn lưu số thực vào cột INTEGER, nên phải kiểm tra kiểu của giá trị.
export const isInteger = (name: string, column: SQLiteColumn) =>
  check(name, sql`typeof(${bare(column)}) = 'integer'`)

export const isNonNegativeInteger = (name: string, column: SQLiteColumn) =>
  check(name, sql`typeof(${bare(column)}) = 'integer' AND ${bare(column)} >= 0`)
