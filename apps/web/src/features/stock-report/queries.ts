import type { StockMovementReportQuery, StockReportQuery } from '@kimhuyhoang/shared'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { api } from '../../lib/api/client'
import { unwrap } from '../../lib/api/errors'
import { fetchAllPages } from '../../lib/api/fetch-all'

export type StockReportFilters = {
  [Key in 'storeId' | 'warehouseId' | 'categoryId']: StockReportQuery[Key] | undefined
}

const reportKey = ['stock-report'] as const

const queryOf = ({ storeId, warehouseId, categoryId }: StockReportFilters) => ({
  ...(storeId && { storeId }),
  ...(warehouseId && { warehouseId }),
  ...(categoryId && { categoryId }),
})

const pageParams = (filters: StockReportFilters, cursor: string | null, limit: number) => ({
  params: { query: { ...queryOf(filters), limit, ...(cursor && { cursor }) } },
})

/** Tải đủ mọi dòng để tìm và sắp xếp trên trình duyệt. */
export function useStockLines(filters: StockReportFilters) {
  return useQuery({
    queryKey: [...reportKey, 'stock', queryOf(filters)],
    queryFn: () =>
      fetchAllPages(async (cursor, limit) =>
        unwrap(await api.GET('/api/v1/stock-report', pageParams(filters, cursor, limit))),
      ),
    placeholderData: keepPreviousData,
  })
}

/** Chỉ Admin: server cộng bằng SQL trên đúng bộ lọc của bảng. */
export function useStockValue(filters: StockReportFilters) {
  return useQuery({
    queryKey: [...reportKey, 'value', queryOf(filters)],
    queryFn: async () =>
      unwrap(await api.GET('/api/v1/stock-report/total-value', { params: { query: queryOf(filters) } })),
    placeholderData: keepPreviousData,
  })
}

export type Period = Pick<StockMovementReportQuery, 'from' | 'to'>

export function useStockMovements(filters: StockReportFilters, period: Period) {
  return useQuery({
    queryKey: [...reportKey, 'movements', queryOf(filters), period],
    queryFn: () =>
      fetchAllPages(async (cursor, limit) => {
        const { params } = pageParams(filters, cursor, limit)
        return unwrap(
          await api.GET('/api/v1/stock-report/movements', {
            params: { query: { ...params.query, ...period } },
          }),
        )
      }),
    placeholderData: keepPreviousData,
  })
}

export function useLowStock(filters: StockReportFilters) {
  return useQuery({
    queryKey: [...reportKey, 'low-stock', queryOf(filters)],
    queryFn: () =>
      fetchAllPages(async (cursor, limit) =>
        unwrap(await api.GET('/api/v1/stock-report/low-stock', pageParams(filters, cursor, limit))),
      ),
    placeholderData: keepPreviousData,
  })
}

export function useReportWarehouses() {
  return useQuery({
    queryKey: [...reportKey, 'warehouses'],
    queryFn: async () => unwrap(await api.GET('/api/v1/stock-report/warehouses')).items,
  })
}
