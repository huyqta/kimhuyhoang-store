import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../../lib/api/client'
import { unwrap } from '../../lib/api/errors'

const storeChoicesKey = ['stores', 'choices'] as const

export function useStoreChoices() {
  return useQuery({
    queryKey: storeChoicesKey,
    queryFn: async () => unwrap(await api.GET('/api/v1/auth/stores')),
  })
}

export function useSelectStore() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: async (storeId: string) => {
      unwrap(await api.POST('/api/v1/auth/current-store', { body: { storeId } }))
    },
    onSuccess: () => {
      // Dữ liệu đã tải thuộc cửa hàng cũ.
      client.removeQueries({ predicate: ({ queryKey }) => !['auth', 'stores'].includes(String(queryKey[0])) })
    },
    // Cả khi lỗi: cửa hàng vừa chọn có thể đã bị ngừng hoặc thu hồi.
    onSettled: () => client.invalidateQueries({ queryKey: storeChoicesKey }),
  })
}
