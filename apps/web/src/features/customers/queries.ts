import type { CreateCustomerInput, CustomerEditForm, CustomerProfile } from '@kimhuyhoang/shared'
import {
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import { api } from '../../lib/api/client'
import { unwrap } from '../../lib/api/errors'
import { fetchAllPages } from '../../lib/api/fetch-all'

const customersKey = ['customers'] as const

export function useCustomers(q: string, { enabled = true } = {}) {
  return useInfiniteQuery({
    queryKey: [...customersKey, q],
    queryFn: async ({ pageParam }) =>
      unwrap(
        await api.GET('/api/v1/customers', {
          params: { query: { ...(q && { q }), ...(pageParam && { cursor: pageParam }) } },
        }),
      ),
    initialPageParam: null as string | null,
    getNextPageParam: (page) => page.nextCursor,
    // Giữ kết quả cũ trong lúc gõ tiếp, để màn hình không nháy.
    placeholderData: keepPreviousData,
    enabled,
  })
}

/** Một khách theo id; `null` thì không hỏi. */
export function useCustomer(id: string | null, { refetchInterval }: { refetchInterval?: number } = {}) {
  return useQuery({
    queryKey: [...customersKey, 'one', id],
    queryFn: async () =>
      unwrap(await api.GET('/api/v1/customers/{id}', { params: { path: { id: id ?? '' } } })),
    enabled: id !== null,
    ...(refetchInterval && { refetchInterval }),
  })
}

/** Toàn bộ khách của cửa hàng, để tìm, nhóm, sắp xếp trên trình duyệt. */
export function useAllCustomers() {
  return useQuery({
    queryKey: [...customersKey, 'all'],
    queryFn: () =>
      fetchAllPages(async (cursor, limit) =>
        unwrap(
          await api.GET('/api/v1/customers', {
            params: { query: { limit, ...(cursor && { cursor }) } },
          }),
        ),
      ),
  })
}

/** Cả khi lỗi cũng tải lại: lỗi thường do danh sách đang xem đã cũ. */
function useRefreshCustomers() {
  const client = useQueryClient()
  return () => client.invalidateQueries({ queryKey: customersKey })
}

export function useCreateCustomer() {
  return useMutation({
    mutationFn: async ({ debtLimit, ...profile }: CreateCustomerInput) =>
      unwrap(
        await api.POST('/api/v1/customers', {
          body: { ...profile, ...(debtLimit != null && { debtLimit }) },
        }),
      ),
    onSettled: useRefreshCustomers(),
  })
}

/** Form của Admin gửi thêm hạn mức nợ. */
export function useUpdateCustomer(id: string) {
  return useMutation({
    mutationFn: async (body: CustomerProfile | CustomerEditForm) =>
      unwrap(await api.PATCH('/api/v1/customers/{id}', { params: { path: { id } }, body })),
    onSettled: useRefreshCustomers(),
  })
}

export function useDeleteCustomer(id: string) {
  return useMutation({
    mutationFn: async () => {
      unwrap(await api.DELETE('/api/v1/customers/{id}', { params: { path: { id } } }))
    },
    onSettled: useRefreshCustomers(),
  })
}
