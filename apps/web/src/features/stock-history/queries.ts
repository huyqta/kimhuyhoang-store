import type { StockCardQuery, StockDocQuery } from '@kimhuyhoang/shared'
import { keepPreviousData, useInfiniteQuery, useQuery } from '@tanstack/react-query'
import { api } from '../../lib/api/client'
import { unwrap } from '../../lib/api/errors'
import type { DocListParams } from '../inventory-docs/use-doc-list'

type StockDocFilters = DocListParams & {
  [Key in 'warehouseId' | 'type' | 'status']: StockDocQuery[Key] | undefined
}

export function useStockDocs({ warehouseId, type, status, ...params }: StockDocFilters) {
  const query = {
    ...params,
    ...(warehouseId && { warehouseId }),
    ...(type && { type }),
    ...(status && { status }),
  }
  return useQuery({
    queryKey: ['stock-docs', query],
    queryFn: async () => unwrap(await api.GET('/api/v1/inventory-docs', { params: { query } })),
    placeholderData: keepPreviousData,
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
