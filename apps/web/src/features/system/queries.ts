import { useQuery } from '@tanstack/react-query'
import { api } from '../../lib/api/client'

export function useHealth() {
  return useQuery({
    queryKey: ['system', 'health'],
    queryFn: async () => {
      const { data, response } = await api.GET('/api/v1/health')
      if (!data) throw new Error(`HTTP ${String(response.status)}`)
      return data
    },
  })
}
