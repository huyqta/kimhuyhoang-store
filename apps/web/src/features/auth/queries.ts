import type { ChangePasswordInput, LoginInput } from '@kimhuyhoang/shared'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useRouter } from 'next/navigation'
import { api } from '../../lib/api/client'
import { unwrap } from '../../lib/api/errors'

export const currentUserKey = ['auth', 'me'] as const

export function useCurrentUser() {
  return useQuery({
    queryKey: currentUserKey,
    queryFn: async () => unwrap(await api.GET('/api/v1/auth/me')),
  })
}

/** Đổi người dùng thì xoá toàn bộ cache để không ai thấy dữ liệu của người trước. */
function useSwitchAccount(to: '/' | '/login') {
  const client = useQueryClient()
  const router = useRouter()
  return () => {
    client.clear()
    router.replace(to)
  }
}

export function useLogin() {
  return useMutation({
    mutationFn: async (body: LoginInput) => unwrap(await api.POST('/api/v1/auth/login', { body })),
    onSuccess: useSwitchAccount('/'),
  })
}

export function useLogout() {
  return useMutation({
    mutationFn: async () => {
      unwrap(await api.POST('/api/v1/auth/logout'))
    },
    onSuccess: useSwitchAccount('/login'),
  })
}

/** API thu hồi mọi phiên, kể cả phiên này. */
export function useChangePassword() {
  return useMutation({
    mutationFn: async (body: ChangePasswordInput) => {
      unwrap(await api.POST('/api/v1/auth/change-password', { body }))
    },
    onSuccess: useSwitchAccount('/login'),
  })
}
