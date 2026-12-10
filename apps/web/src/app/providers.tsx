'use client'

import { hashKey, MutationCache, QueryCache, QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useState, type ReactNode } from 'react'
import { Toaster } from '../components/ui/toast'
import { currentUserKey } from '../features/auth/queries'
import { ApiError, isUnauthenticated } from '../lib/api/errors'

function createQueryClient(): QueryClient {
  // Phiên hết hạn giữa chừng: hỏi lại "tôi là ai", khung ứng dụng sẽ đưa về trang đăng nhập.
  const recheckSession = (error: unknown) => {
    if (isUnauthenticated(error)) void client.invalidateQueries({ queryKey: currentUserKey })
  }
  const client: QueryClient = new QueryClient({
    queryCache: new QueryCache({
      onError: (error, query) => {
        // Chính câu hỏi "tôi là ai" bị 401 thì không hỏi lại, tránh lặp vô hạn.
        if (query.queryHash !== hashKey(currentUserKey)) recheckSession(error)
      },
    }),
    mutationCache: new MutationCache({ onError: recheckSession }),
    defaultOptions: {
      queries: {
        // Một lần thử lại: mặc định 3 lần làm trạng thái lỗi hiện quá chậm. Lỗi 4xx thử lại vô ích.
        retry: (failures, error) => failures < 1 && !(error instanceof ApiError && error.status < 500),
      },
    },
  })
  return client
}

export function Providers({ children }: Readonly<{ children: ReactNode }>) {
  const [client] = useState(createQueryClient)
  return (
    <QueryClientProvider client={client}>
      {children}
      <Toaster />
    </QueryClientProvider>
  )
}
