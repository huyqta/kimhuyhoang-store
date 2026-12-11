import { keepPreviousData, useQuery } from '@tanstack/react-query'
import type { Period } from '../../components/ui/period-inputs'
import { api } from '../../lib/api/client'
import { unwrap } from '../../lib/api/errors'

const reportKey = ['debt-report'] as const

const storeQuery = (storeId: string | undefined) => (storeId ? { storeId } : {})

export function useDebtReport(storeId: string | undefined) {
  return useQuery({
    queryKey: [...reportKey, 'outstanding', storeQuery(storeId)],
    queryFn: async () =>
      unwrap(await api.GET('/api/v1/debt-report', { params: { query: storeQuery(storeId) } })),
    placeholderData: keepPreviousData,
  })
}

export function useDebtMovements({ from, to }: Period, storeId: string | undefined) {
  const query = { from, to, ...storeQuery(storeId) }
  return useQuery({
    queryKey: [...reportKey, 'movements', query],
    queryFn: async () => unwrap(await api.GET('/api/v1/debt-report/movements', { params: { query } })),
    placeholderData: keepPreviousData,
  })
}
