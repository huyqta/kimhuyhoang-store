import { useQuery } from '@tanstack/react-query'
import { api } from '../../lib/api/client'
import { unwrap } from '../../lib/api/errors'

export function useDashboard() {
  return useQuery({
    queryKey: ['dashboard', 'today'],
    queryFn: async () => unwrap(await api.GET('/api/v1/dashboard')),
  })
}

/** Chỉ Admin. */
export function useStoreComparison() {
  return useQuery({
    queryKey: ['dashboard', 'stores'],
    queryFn: async () => unwrap(await api.GET('/api/v1/dashboard/stores')),
  })
}
