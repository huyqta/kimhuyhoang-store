import type { CreateTransferDocInput } from '@kimhuyhoang/shared'
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../../lib/api/client'
import { unwrap } from '../../lib/api/errors'

const transferDocsKey = ['transfer-docs'] as const

export function useTransferDocs() {
  return useInfiniteQuery({
    queryKey: [...transferDocsKey, 'list'],
    queryFn: async ({ pageParam }) =>
      unwrap(
        await api.GET('/api/v1/transfer-docs', {
          params: { query: { ...(pageParam && { cursor: pageParam }) } },
        }),
      ),
    initialPageParam: null as string | null,
    getNextPageParam: (page) => page.nextCursor,
  })
}

export function useTransferDoc(id: string | null) {
  return useQuery({
    queryKey: [...transferDocsKey, id],
    enabled: id !== null,
    queryFn: async () =>
      unwrap(await api.GET('/api/v1/transfer-docs/{id}', { params: { path: { id: id ?? '' } } })),
  })
}

/** `docId` là ID do trình duyệt sinh khi mở form (R13): gửi lại cùng ID không chuyển hai lần. */
export function useCreateTransferDoc(docId: string) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: async (body: Omit<CreateTransferDocInput, 'id'>) =>
      unwrap(await api.POST('/api/v1/transfer-docs', { body: { ...body, id: docId } })),
    // Cả khi lỗi: phiếu có thể đã được lưu ở lần gửi trước.
    onSettled: () => client.invalidateQueries({ queryKey: transferDocsKey }),
  })
}
