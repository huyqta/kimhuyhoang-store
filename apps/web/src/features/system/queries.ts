import { useQuery } from '@tanstack/react-query'
import { api } from '../../lib/api/client'
import { unwrap } from '../../lib/api/errors'

export function useHealth() {
  return useQuery({
    queryKey: ['system', 'health'],
    queryFn: async () => unwrap(await api.GET('/api/v1/health')),
  })
}
