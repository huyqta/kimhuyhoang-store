import { type SQL, sql } from 'drizzle-orm'

/**
 * `SP` + số lớn nhất đang có + `offset`, tính ngay trong câu ghi nên hai request không nhận
 * cùng mã (R4).
 */
export const autoCode = (offset: SQL) => sql`'SP' || printf('%06d', ${offset} + coalesce((
  SELECT max(CAST(substr(p.code, 3) AS INTEGER)) FROM products AS p
  WHERE p.code >= 'SP' AND p.code < 'SQ' AND length(p.code) <= 17
    AND substr(p.code, 3) NOT GLOB '*[^0-9]*'), 0))`
