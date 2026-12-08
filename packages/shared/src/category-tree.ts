import type { Category } from './schemas/categories'

export type CategoryRow = Category & { depth: number }

/** Cây nhóm hàng trải phẳng theo thứ tự hiển thị, kèm cấp để thụt lề. */
export function flattenCategoryTree(items: Category[]): CategoryRow[] {
  const ids = new Set(items.map((item) => item.id))
  const children = new Map<string | null, Category[]>()
  for (const item of [...items].sort((a, b) => a.name.localeCompare(b.name, 'vi'))) {
    // Danh sách tải qua nhiều trang có thể thiếu cha: vẫn phải hiện nhóm con.
    const parent = item.parentId && ids.has(item.parentId) ? item.parentId : null
    children.set(parent, [...(children.get(parent) ?? []), item])
  }
  const rowsUnder = (parent: string | null, depth: number): CategoryRow[] =>
    (children.get(parent) ?? []).flatMap((item) => [{ ...item, depth }, ...rowsUnder(item.id, depth + 1)])
  return rowsUnder(null, 0)
}

/** Các dòng được phép làm cha của `id`: mọi dòng trừ chính nó và con cháu. */
export function withoutSubtree(rows: CategoryRow[], id: string): CategoryRow[] {
  const start = rows.findIndex((row) => row.id === id)
  const depth = rows[start]?.depth
  if (depth === undefined) return rows
  let end = start + 1
  while ((rows[end]?.depth ?? -1) > depth) end++
  return [...rows.slice(0, start), ...rows.slice(end)]
}
