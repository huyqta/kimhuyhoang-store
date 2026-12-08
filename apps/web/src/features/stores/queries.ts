import type {
  CreateStoreInput,
  CreateWarehouseInput,
  StoreProfile,
  WarehouseProfile,
} from '@kimhuyhoang/shared'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../../lib/api/client'
import { unwrap } from '../../lib/api/errors'
import { fetchAllPages } from '../../lib/api/pages'

/** Mọi truy vấn về cửa hàng (kể cả danh sách để chọn) nằm dưới khoá này. */
const storesKey = ['stores'] as const
const storeChoicesKey = [...storesKey, 'choices'] as const
const warehousesKey = ['warehouses'] as const

// Một gia đình chỉ có vài cửa hàng và vài kho.
const pageQuery = (cursor: string | null) => ({
  params: { query: { limit: 200, ...(cursor && { cursor }) } },
})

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

/** Cả cửa hàng đã ngừng, cho màn quản lý. */
export function useStores() {
  return useQuery({
    queryKey: [...storesKey, 'all'],
    queryFn: () =>
      fetchAllPages(async (cursor) => unwrap(await api.GET('/api/v1/stores', pageQuery(cursor)))),
  })
}

export function useWarehouses() {
  return useQuery({
    queryKey: warehousesKey,
    queryFn: () =>
      fetchAllPages(async (cursor) => unwrap(await api.GET('/api/v1/warehouses', pageQuery(cursor)))),
  })
}

/** Cả khi lỗi cũng tải lại: người khác có thể vừa đổi dữ liệu. */
function useRefresh() {
  const client = useQueryClient()
  return () =>
    Promise.all([
      client.invalidateQueries({ queryKey: storesKey }),
      client.invalidateQueries({ queryKey: warehousesKey }),
    ])
}

export function useCreateStore() {
  return useMutation({
    mutationFn: async (body: CreateStoreInput) => unwrap(await api.POST('/api/v1/stores', { body })),
    onSettled: useRefresh(),
  })
}

export function useUpdateStore(id: string) {
  return useMutation({
    mutationFn: async (body: StoreProfile) =>
      unwrap(await api.PATCH('/api/v1/stores/{id}', { params: { path: { id } }, body })),
    onSettled: useRefresh(),
  })
}

export function useToggleStoreActive({ id, isActive }: { id: string; isActive: boolean }) {
  return useMutation({
    mutationFn: async () => {
      const params = { path: { id } }
      unwrap(
        isActive
          ? await api.POST('/api/v1/stores/{id}/deactivate', { params })
          : await api.POST('/api/v1/stores/{id}/activate', { params }),
      )
    },
    onSettled: useRefresh(),
  })
}

export function useCreateWarehouse() {
  return useMutation({
    mutationFn: async (body: CreateWarehouseInput) => unwrap(await api.POST('/api/v1/warehouses', { body })),
    onSettled: useRefresh(),
  })
}

export function useUpdateWarehouse(id: string) {
  return useMutation({
    mutationFn: async (body: WarehouseProfile) =>
      unwrap(await api.PATCH('/api/v1/warehouses/{id}', { params: { path: { id } }, body })),
    onSettled: useRefresh(),
  })
}

export function useToggleWarehouseActive({ id, isActive }: { id: string; isActive: boolean }) {
  return useMutation({
    mutationFn: async () => {
      const params = { path: { id } }
      unwrap(
        isActive
          ? await api.POST('/api/v1/warehouses/{id}/deactivate', { params })
          : await api.POST('/api/v1/warehouses/{id}/activate', { params }),
      )
    },
    onSettled: useRefresh(),
  })
}

export function useSetDefaultWarehouse(id: string) {
  return useMutation({
    mutationFn: async () => {
      unwrap(await api.POST('/api/v1/warehouses/{id}/set-default', { params: { path: { id } } }))
    },
    onSettled: useRefresh(),
  })
}
