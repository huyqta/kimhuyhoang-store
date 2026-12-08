import type { Category, CategoryInput, CategoryList } from '@kimhuyhoang/shared'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../../lib/api/client'
import { unwrap } from '../../lib/api/errors'

const categoriesKey = ['categories'] as const

/** Cây cần đủ mọi nhóm nên đi hết các trang. */
async function fetchAllCategories(): Promise<Category[]> {
  const items: Category[] = []
  let cursor: string | null = null
  do {
    const page: CategoryList = unwrap(
      await api.GET('/api/v1/categories', {
        params: { query: { limit: 200, ...(cursor && { cursor }) } },
      }),
    )
    items.push(...page.items)
    cursor = page.nextCursor
  } while (cursor)
  return items
}

export function useCategories() {
  return useQuery({ queryKey: categoriesKey, queryFn: fetchAllCategories })
}

/** Cả khi lỗi cũng tải lại: lỗi thường do danh sách đang xem đã cũ. */
function useRefreshCategories() {
  const client = useQueryClient()
  return () => client.invalidateQueries({ queryKey: categoriesKey })
}

/** Có `id` là sửa, không có là tạo mới. */
export function useSaveCategory(id?: string) {
  return useMutation({
    mutationFn: async (body: CategoryInput) =>
      unwrap(
        id
          ? await api.PATCH('/api/v1/categories/{id}', { params: { path: { id } }, body })
          : await api.POST('/api/v1/categories', { body }),
      ),
    onSettled: useRefreshCategories(),
  })
}

export function useDeleteCategory(id: string) {
  return useMutation({
    mutationFn: async () => {
      unwrap(await api.DELETE('/api/v1/categories/{id}', { params: { path: { id } } }))
    },
    onSettled: useRefreshCategories(),
  })
}
