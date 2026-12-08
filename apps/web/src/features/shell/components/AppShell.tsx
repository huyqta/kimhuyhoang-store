'use client'

import type { CurrentUser } from '@kimhuyhoang/shared'
import { usePathname, useRouter } from 'next/navigation'
import { useEffect, type ReactNode } from 'react'
import { Button } from '../../../components/ui/button'
import { CenteredCard } from '../../../components/ui/centered-card'
import { ErrorAlert } from '../../../components/ui/error-alert'
import { Loading } from '../../../components/ui/loading'
import { t } from '../../../i18n/vi'
import { errorMessage, isUnauthenticated } from '../../../lib/api/errors'
import { LogoutButton } from '../../auth/components/LogoutButton'
import { useCurrentUser } from '../../auth/queries'
import { StorePicker } from '../../stores/components/StorePicker'
import { useStoreChoices } from '../../stores/queries'
import { isAppPath, normalizePath } from '../nav'
import { AppFrame } from './AppFrame'

function LoadFailed({ error, onRetry }: Readonly<{ error: unknown; onRetry: () => void }>) {
  return (
    <CenteredCard title={t.appName}>
      <ErrorAlert message={errorMessage(error)} />
      <Button onClick={onRetry}>{t.common.retry}</Button>
    </CenteredCard>
  )
}

/**
 * Chưa biết người dùng là ai. Đây cũng là HTML tĩnh của mọi trang trong ứng dụng: smoke test sau
 * deploy (deploy.yml) tải "/" và tìm thẻ h1.
 */
function Starting() {
  return (
    <CenteredCard title={t.appName}>
      <Loading />
    </CenteredCard>
  )
}

/** Đã đăng nhập: bắt chọn cửa hàng trước khi vào ứng dụng. */
function StoreGate({ user, children }: Readonly<{ user: CurrentUser; children: ReactNode }>) {
  const { data, error, refetch } = useStoreChoices()

  if (!data) return error ? <LoadFailed error={error} onRetry={() => void refetch()} /> : <Loading />
  if (!data.currentStoreId && data.items.length > 0) return <StorePicker stores={data.items} />
  // Admin chưa có cửa hàng nào vẫn phải vào được để tạo cửa hàng.
  if (data.items.length === 0 && user.role === 'USER') {
    return (
      <CenteredCard title={t.stores.unassignedTitle}>
        <p>{t.stores.unassignedHint}</p>
        <LogoutButton />
      </CenteredCard>
    )
  }
  return (
    <AppFrame user={user} choices={data}>
      {children}
    </AppFrame>
  )
}

/** Chỉ cho vào khi đã đăng nhập. */
function SessionGate({ children }: Readonly<{ children: ReactNode }>) {
  const router = useRouter()
  const { data, error, refetch } = useCurrentUser()
  const signedOut = isUnauthenticated(error)

  useEffect(() => {
    if (signedOut) router.replace('/login')
  }, [signedOut, router])

  if (signedOut) return <Starting />
  // Còn `data` thì giữ nguyên màn hình dù lần hỏi lại vừa lỗi mạng.
  if (!data) return error ? <LoadFailed error={error} onRetry={() => void refetch()} /> : <Starting />
  return <StoreGate user={data}>{children}</StoreGate>
}

/** Gắn ở layout gốc để khung không bị dựng lại khi chuyển trang. */
export function AppShell({ children }: Readonly<{ children: ReactNode }>) {
  const path = normalizePath(usePathname())
  return isAppPath(path) ? <SessionGate>{children}</SessionGate> : children
}
