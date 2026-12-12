import { type SQL, sql } from 'drizzle-orm'

/** Mã khách hàng và mã hàng tự sinh. */
type CodePrefix = 'KH' | 'SP'

/**
 * Tiền tố + số lớn nhất từng dùng + `offset`, tính ngay trong câu ghi nên hai request không nhận
 * cùng mã (R4). Trigger trên bảng được ghi nâng bộ đếm trong cùng câu đó, và xoá bản ghi không
 * hạ bộ đếm. `%06d` chỉ đệm cho đủ 6 chữ số, số lớn hơn không bị cắt.
 */
export const nextCode = (prefix: CodePrefix, offset: SQL = sql`1`) =>
  sql`${prefix} || printf('%06d', ${offset} + coalesce((
    SELECT c.last_no FROM code_counters AS c WHERE c.prefix = ${prefix}), 0))`
