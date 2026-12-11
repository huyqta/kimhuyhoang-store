import type { CreateApiTokenInput } from '@kimhuyhoang/shared'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../../lib/api/client'
import { unwrap } from '../../lib/api/errors'
import { fetchAllPages } from '../../lib/api/pages'

const apiTokensKey = ['api-tokens'] as const

export function useApiTokens() {
  return useQuery({
    queryKey: apiTokensKey,
    // Chỉ vài token cho bot và script.
    queryFn: () =>
      fetchAllPages(async (cursor) =>
        unwrap(
          await api.GET('/api/v1/api-tokens', {
            params: { query: { limit: 200, ...(cursor && { cursor }) } },
          }),
        ),
      ),
  })
}

function useRefreshApiTokens() {
  const client = useQueryClient()
  return () => client.invalidateQueries({ queryKey: apiTokensKey })
}

export function useCreateApiToken() {
  return useMutation({
    mutationFn: async (body: CreateApiTokenInput) => unwrap(await api.POST('/api/v1/api-tokens', { body })),
    // Token gốc không được nằm lại trong cache sau khi đóng hộp thoại.
    gcTime: 0,
    onSettled: useRefreshApiTokens(),
  })
}

export function useRevokeApiToken(id: string) {
  return useMutation({
    mutationFn: async () => {
      unwrap(await api.POST('/api/v1/api-tokens/{id}/revoke', { params: { path: { id } } }))
    },
    onSettled: useRefreshApiTokens(),
  })
}
