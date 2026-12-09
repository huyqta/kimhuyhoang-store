import type { CategoryInput } from '@kimhuyhoang/shared'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../../lib/api/client'
import { unwrap } from '../../lib/api/errors'
import { fetchAllPages } from '../../lib/api/pages'

const categoriesKey = ['categories'] as const

/** Cây cần đủ mọi nhóm. */
export const fetchCategories = () =>
  fetchAllPages(async (cursor) =>
    unwrap(
      await api.GET('/api/v1/categories', {
        params: { query: { limit: 200, ...(cursor && { cursor }) } },
      }),
    ),
  )

export function useCategories() {
  return useQuery({ queryKey: categoriesKey, queryFn: fetchCategories })
}

/** Cả khi lỗi cũng tải lại: lỗi thường do danh sách đang xem đã cũ. */
export function useRefreshCategories() {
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
