import type { Settings } from '@kimhuyhoang/shared'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../../lib/api/client'
import { unwrap } from '../../lib/api/errors'

const settingsKey = ['settings'] as const

export function useSettings() {
  return useQuery({
    queryKey: settingsKey,
    queryFn: async () => unwrap(await api.GET('/api/v1/settings')),
  })
}

export function useSaveSettings() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: async (body: Partial<Settings>) => unwrap(await api.PATCH('/api/v1/settings', { body })),
    onSettled: () => client.invalidateQueries({ queryKey: settingsKey }),
  })
}
