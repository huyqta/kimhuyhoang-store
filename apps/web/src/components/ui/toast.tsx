'use client'

import { lazy, Suspense } from 'react'
import { t } from '../../i18n/vi'

// Tải sau JS ban đầu: toast chỉ cần khi người dùng đã thao tác (ngân sách trong quality-gates.md).
const Sonner = lazy(async () => ({ default: (await import('sonner')).Toaster }))

/** Gắn một lần ở `providers.tsx`. Chỉ báo kết quả; lỗi vẫn hiện tại chỗ (docs/conventions/ui.md §5). */
export function Toaster() {
  return (
    <Suspense fallback={null}>
      <Sonner
        position="bottom-right"
        duration={3000}
        containerAriaLabel={t.common.notifications}
        toastOptions={{ className: 'font-sans' }}
      />
    </Suspense>
  )
}

/** Báo một thao tác ghi đã xong. */
export const notifySuccess = (message: string) => {
  void import('sonner').then(({ toast }) => {
    toast.success(message)
  })
}
