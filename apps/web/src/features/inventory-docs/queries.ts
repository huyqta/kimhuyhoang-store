import type { ImportDocContent, ImportDocQuery } from '@kimhuyhoang/shared'
import {
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import { api } from '../../lib/api/client'
import { unwrap } from '../../lib/api/errors'

const importDocsKey = ['import-docs'] as const

export function useImportDocs(status: ImportDocQuery['status']) {
  return useInfiniteQuery({
    queryKey: [...importDocsKey, 'list', status ?? 'all'],
    queryFn: async ({ pageParam }) =>
      unwrap(
        await api.GET('/api/v1/import-docs', {
          params: { query: { ...(status && { status }), ...(pageParam && { cursor: pageParam }) } },
        }),
      ),
    initialPageParam: null as string | null,
    getNextPageParam: (page) => page.nextCursor,
    placeholderData: keepPreviousData,
  })
}

export function useImportDoc(id: string | null) {
  return useQuery({
    queryKey: [...importDocsKey, id],
    enabled: id !== null,
    queryFn: async () =>
      unwrap(await api.GET('/api/v1/import-docs/{id}', { params: { path: { id: id ?? '' } } })),
  })
}

/** `docId` là ID do trình duyệt sinh (R13); `existing` là phiếu nháp đang sửa. */
export function useSaveImportDoc(docId: string, existing: boolean) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: async (body: ImportDocContent) =>
      unwrap(
        existing
          ? await api.PUT('/api/v1/import-docs/{id}', { params: { path: { id: docId } }, body })
          : await api.POST('/api/v1/import-docs', { body: { ...body, id: docId } }),
      ),
    // Cả khi lỗi: phiếu có thể đã được lưu hoặc hoàn thành ở lần gửi trước.
    onSettled: () => client.invalidateQueries({ queryKey: importDocsKey }),
  })
}

/** Tìm hàng đang kinh doanh để thêm vào phiếu; không gọi khi chưa gõ gì. */
export function useProductSearch(q: string) {
  return useQuery({
    queryKey: ['products', 'picker', q],
    enabled: q !== '',
    queryFn: async () =>
      unwrap(await api.GET('/api/v1/products', { params: { query: { q, limit: 8, status: 'active' } } })),
  })
}
