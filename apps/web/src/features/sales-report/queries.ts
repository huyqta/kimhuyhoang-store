import type { SalesReportGroup } from '@kimhuyhoang/shared'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import type { Period } from '../../components/ui/period-inputs'
import { api } from '../../lib/api/client'
import { unwrap } from '../../lib/api/errors'

export type SalesReportFilters = Period & { storeId: string | undefined }

const reportKey = ['sales-report'] as const

const queryOf = ({ from, to, storeId }: SalesReportFilters) => ({ from, to, ...(storeId && { storeId }) })

export function useSalesReport(filters: SalesReportFilters, groupBy: SalesReportGroup) {
  return useQuery({
    queryKey: [...reportKey, 'summary', queryOf(filters), groupBy],
    queryFn: async () =>
      unwrap(await api.GET('/api/v1/sales-report', { params: { query: { ...queryOf(filters), groupBy } } })),
    placeholderData: keepPreviousData,
  })
}

export function useTopProducts(filters: SalesReportFilters) {
  return useQuery({
    queryKey: [...reportKey, 'top-products', queryOf(filters)],
    queryFn: async () =>
      unwrap(await api.GET('/api/v1/sales-report/top-products', { params: { query: queryOf(filters) } })),
    placeholderData: keepPreviousData,
  })
}
