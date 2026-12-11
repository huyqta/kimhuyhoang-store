import { PAGE_LIMIT_MAX } from '@kimhuyhoang/shared'
import { t } from '../../i18n/vi'
import { ApiError } from './errors'

// 200 × 50 = 10.000 dòng: đủ cho danh mục của cửa hàng gia đình, và chặn vòng lặp nếu API trả cursor sai.
const MAX_PAGES = 50

interface Page<Item extends { id: string }> {
  items: Item[]
  nextCursor: string | null
}

/**
 * Tải lần lượt mọi trang của một danh sách: danh mục nhỏ để lọc trên trình duyệt, hoặc để xuất Excel.
 * Bỏ dòng trùng `id`: có người sửa tên trong lúc đang tải thì một dòng có thể sang trang sau.
 */
export async function fetchAllPages<Item extends { id: string }>(
  fetchPage: (cursor: string | null, limit: number) => Promise<Page<Item>>,
  maxPages = MAX_PAGES,
): Promise<Item[]> {
  const items = new Map<string, Item>()
  let cursor: string | null = null
  for (let page = 0; page < maxPages; page += 1) {
    const result: Page<Item> = await fetchPage(cursor, PAGE_LIMIT_MAX)
    for (const item of result.items) items.set(item.id, item)
    if (!result.nextCursor) return [...items.values()]
    cursor = result.nextCursor
  }
  throw new ApiError(0, t.errors.tooManyRows)
}
