import type { CreateUserInput, ResetPasswordInput, UserProfile } from '@kimhuyhoang/shared'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../../lib/api/client'
import { unwrap } from '../../lib/api/errors'
import { fetchAllPages } from '../../lib/api/pages'
import { currentUserKey } from '../auth/queries'

const usersKey = ['users'] as const

export function useUsers({ enabled = true } = {}) {
  return useQuery({
    queryKey: usersKey,
    enabled,
    // Một gia đình chỉ có vài chục tài khoản.
    queryFn: () =>
      fetchAllPages(async (cursor) =>
        unwrap(
          await api.GET('/api/v1/users', { params: { query: { limit: 200, ...(cursor && { cursor }) } } }),
        ),
      ),
  })
}

/** Cả khi lỗi cũng tải lại. Admin có thể vừa sửa chính mình nên hỏi lại cả người đang đăng nhập. */
function useRefreshUsers() {
  const client = useQueryClient()
  return () =>
    Promise.all([
      client.invalidateQueries({ queryKey: usersKey }),
      client.invalidateQueries({ queryKey: currentUserKey }),
    ])
}

export function useCreateUser() {
  return useMutation({
    mutationFn: async (body: CreateUserInput) => unwrap(await api.POST('/api/v1/users', { body })),
    onSettled: useRefreshUsers(),
  })
}

export function useUpdateUser(id: string) {
  return useMutation({
    mutationFn: async (body: UserProfile) =>
      unwrap(await api.PATCH('/api/v1/users/{id}', { params: { path: { id } }, body })),
    onSettled: useRefreshUsers(),
  })
}

/** Khoá tài khoản đang mở, mở khoá tài khoản đang khoá. */
export function useToggleUserActive({ id, isActive }: { id: string; isActive: boolean }) {
  return useMutation({
    mutationFn: async () => {
      const params = { path: { id } }
      unwrap(
        isActive
          ? await api.POST('/api/v1/users/{id}/deactivate', { params })
          : await api.POST('/api/v1/users/{id}/activate', { params }),
      )
    },
    onSettled: useRefreshUsers(),
  })
}

export function useResetPassword(id: string) {
  return useMutation({
    mutationFn: async (body: ResetPasswordInput) => {
      unwrap(await api.POST('/api/v1/users/{id}/reset-password', { params: { path: { id } }, body }))
    },
  })
}
