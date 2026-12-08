interface Page<Item> {
  items: Item[]
  nextCursor: string | null
}

/** Đi hết các trang của một danh mục nhỏ mà màn hình cần đủ. */
export async function fetchAllPages<Item>(
  fetchPage: (cursor: string | null) => Promise<Page<Item>>,
): Promise<Item[]> {
  const items: Item[] = []
  let cursor: string | null = null
  do {
    const page: Page<Item> = await fetchPage(cursor)
    items.push(...page.items)
    cursor = page.nextCursor
  } while (cursor)
  return items
}
