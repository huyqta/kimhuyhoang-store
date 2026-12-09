import type { StockCardQuery, StockDocQuery } from '@kimhuyhoang/shared'
import { useInfiniteQuery } from '@tanstack/react-query'
import { api } from '../../lib/api/client'
import { unwrap } from '../../lib/api/errors'

export type StockDocFilters = Omit<StockDocQuery, 'limit' | 'cursor'>

/** Bỏ trường rỗng của form lọc để không gửi `from=` lên API. */
const present = (filters: Record<string, unknown>) =>
  Object.fromEntries(Object.entries(filters).filter(([, value]) => value !== undefined && value !== ''))

export function useStockDocs(filters: StockDocFilters) {
  return useInfiniteQuery({
    queryKey: ['stock-docs', filters],
    queryFn: async ({ pageParam }) =>
      unwrap(
        await api.GET('/api/v1/inventory-docs', {
          params: { query: { ...present({ ...filters }), ...(pageParam && { cursor: pageParam }) } },
        }),
      ),
    initialPageParam: null as string | null,
    getNextPageParam: (page) => page.nextCursor,
  })
}

export type StockCardFilters = Omit<StockCardQuery, 'limit' | 'cursor'>

export function useStockCard(filters: StockCardFilters | null) {
  return useInfiniteQuery({
    queryKey: ['stock-card', filters],
    enabled: filters !== null,
    queryFn: async ({ pageParam }) => {
      const { productId = '', warehouseId = '', from, to } = filters ?? {}
      return unwrap(
        await api.GET('/api/v1/stock-card', {
          params: {
            query: {
              productId,
              warehouseId,
              ...(from && { from }),
              ...(to && { to }),
              ...(pageParam && { cursor: pageParam }),
            },
          },
        }),
      )
    },
    initialPageParam: null as string | null,
    getNextPageParam: (page) => page.nextCursor,
  })
}
