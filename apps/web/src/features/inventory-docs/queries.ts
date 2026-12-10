import type { ImportDocContent, ImportDocQuery } from '@kimhuyhoang/shared'
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../../lib/api/client'
import { unwrap } from '../../lib/api/errors'
import type { DocListParams } from './use-doc-list'

const importDocsKey = ['import-docs'] as const

export function useImportDocs(params: DocListParams & { status?: NonNullable<ImportDocQuery['status']> }) {
  return useQuery({
    queryKey: [...importDocsKey, 'list', params],
    queryFn: async () => unwrap(await api.GET('/api/v1/import-docs', { params: { query: params } })),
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
