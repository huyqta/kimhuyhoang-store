import type { CategoryRow } from '@kimhuyhoang/shared'

/** Ký tự trắng không ngắt: trình duyệt giữ nguyên trong `<option>`. */
const INDENT = '\u00a0\u00a0\u00a0'

/** Các `<option>` của cây nhóm hàng, thụt theo cấp. */
export function CategoryOptions({ rows }: Readonly<{ rows: CategoryRow[] }>) {
  return rows.map((row) => (
    <option key={row.id} value={row.id}>
      {INDENT.repeat(row.depth) + row.name}
    </option>
  ))
}
