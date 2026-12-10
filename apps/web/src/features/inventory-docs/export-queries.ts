import type { CreateExportDocInput } from '@kimhuyhoang/shared'
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../../lib/api/client'
import { unwrap } from '../../lib/api/errors'
import type { DocListParams } from './use-doc-list'

const exportDocsKey = ['export-docs'] as const

export function useExportDocs(params: DocListParams) {
  return useQuery({
    queryKey: [...exportDocsKey, 'list', params],
    queryFn: async () => unwrap(await api.GET('/api/v1/export-docs', { params: { query: params } })),
    placeholderData: keepPreviousData,
  })
}

export function useExportDoc(id: string | null) {
  return useQuery({
    queryKey: [...exportDocsKey, id],
    enabled: id !== null,
    queryFn: async () =>
      unwrap(await api.GET('/api/v1/export-docs/{id}', { params: { path: { id: id ?? '' } } })),
  })
}

/** `docId` là ID do trình duyệt sinh khi mở form (R13): gửi lại cùng ID không xuất hai lần. */
export function useCreateExportDoc(docId: string) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: async (body: Omit<CreateExportDocInput, 'id'>) =>
      unwrap(await api.POST('/api/v1/export-docs', { body: { ...body, id: docId } })),
    // Cả khi lỗi: phiếu có thể đã được lưu ở lần gửi trước.
    onSettled: () => client.invalidateQueries({ queryKey: exportDocsKey }),
  })
}
