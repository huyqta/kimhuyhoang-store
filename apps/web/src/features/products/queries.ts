import type {
  CreateProductInput,
  ProductProfile,
  ProductQuery,
  UpdateStorePricesInput,
} from '@kimhuyhoang/shared'
import {
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import { api } from '../../lib/api/client'
import { unwrap } from '../../lib/api/errors'
import { resizeImage } from '../../lib/resize-image'

export interface ProductFilters {
  q: string
  /** Chuỗi rỗng: mọi nhóm. */
  categoryId: string
  status: ProductQuery['status']
  lowStock: boolean
}

const productsKey = ['products'] as const

export function useProducts({ q, categoryId, status, lowStock }: ProductFilters) {
  const query = {
    status,
    ...(q && { q }),
    ...(categoryId && { categoryId }),
    ...(lowStock && { lowStock: 'true' as const }),
  }
  return useInfiniteQuery({
    queryKey: [...productsKey, query],
    queryFn: async ({ pageParam }) =>
      unwrap(
        await api.GET('/api/v1/products', {
          params: { query: { ...query, ...(pageParam && { cursor: pageParam }) } },
        }),
      ),
    initialPageParam: null as string | null,
    getNextPageParam: (page) => page.nextCursor,
    // Giữ kết quả cũ trong lúc gõ tiếp, để màn hình không nháy.
    placeholderData: keepPreviousData,
  })
}

/** Cả khi lỗi cũng tải lại: lỗi thường do danh sách đang xem đã cũ. */
export function useRefreshProducts() {
  const client = useQueryClient()
  return () => client.invalidateQueries({ queryKey: productsKey })
}

export function useCreateProduct() {
  return useMutation({
    mutationFn: async (body: CreateProductInput) => unwrap(await api.POST('/api/v1/products', { body })),
    onSettled: useRefreshProducts(),
  })
}

export function useUpdateProduct(id: string) {
  return useMutation({
    mutationFn: async (body: ProductProfile) =>
      unwrap(await api.PATCH('/api/v1/products/{id}', { params: { path: { id } }, body })),
    onSettled: useRefreshProducts(),
  })
}

export function useDeleteProduct(id: string) {
  return useMutation({
    mutationFn: async () => {
      unwrap(await api.DELETE('/api/v1/products/{id}', { params: { path: { id } } }))
    },
    onSettled: useRefreshProducts(),
  })
}

export function useStorePrices(id: string) {
  return useQuery({
    queryKey: [...productsKey, id, 'store-prices'],
    queryFn: async () =>
      unwrap(await api.GET('/api/v1/products/{id}/store-prices', { params: { path: { id } } })),
  })
}

export function useSetStorePrices(id: string) {
  return useMutation({
    mutationFn: async (body: UpdateStorePricesInput) =>
      unwrap(await api.PATCH('/api/v1/products/{id}/store-prices', { params: { path: { id } }, body })),
    onSettled: useRefreshProducts(),
  })
}

export class UnreadableImageError extends Error {}

export function useSetProductImage(id: string) {
  return useMutation({
    mutationFn: async (file: File) => {
      const image = await resizeImage(file).catch((cause: unknown) => {
        throw new UnreadableImageError('Cannot read image', { cause })
      })
      return unwrap(
        await api.PUT('/api/v1/products/{id}/image', {
          params: { path: { id } },
          // Body là chính file; kiểu sinh từ OpenAPI chỉ biết "chuỗi nhị phân" nên đưa file qua serializer.
          body: '',
          bodySerializer: () => image,
          headers: { 'content-type': image.type },
        }),
      )
    },
    onSettled: useRefreshProducts(),
  })
}

export function useRemoveProductImage(id: string) {
  return useMutation({
    mutationFn: async () =>
      unwrap(await api.DELETE('/api/v1/products/{id}/image', { params: { path: { id } } })),
    onSettled: useRefreshProducts(),
  })
}

/** Ngừng kinh doanh hàng đang bán, bán lại hàng đã ngừng. */
export function useToggleProductActive({ id, isActive }: { id: string; isActive: boolean }) {
  return useMutation({
    mutationFn: async () => {
      const params = { path: { id } }
      unwrap(
        isActive
          ? await api.POST('/api/v1/products/{id}/deactivate', { params })
          : await api.POST('/api/v1/products/{id}/activate', { params }),
      )
    },
    onSettled: useRefreshProducts(),
  })
}
