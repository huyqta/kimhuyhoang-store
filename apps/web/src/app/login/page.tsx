'use client'

import { useRouter } from 'next/navigation'
import { useEffect } from 'react'
import { CenteredCard } from '../../components/ui/centered-card'
import { LoginForm } from '../../features/auth/components/LoginForm'
import { useCurrentUser } from '../../features/auth/queries'
import { ApiStatus } from '../../features/system/components/ApiStatus'
import { t } from '../../i18n/vi'

export default function LoginPage() {
  const router = useRouter()
  // `isSuccess`, không phải `data`: phiên vừa hết hạn thì cache vẫn còn người dùng cũ kèm lỗi 401.
  const { isSuccess } = useCurrentUser()
  useEffect(() => {
    if (isSuccess) router.replace('/')
  }, [isSuccess, router])

  return (
    <CenteredCard title={t.appName}>
      <h2 className="text-xl font-semibold">{t.auth.loginTitle}</h2>
      <LoginForm />
      <ApiStatus />
    </CenteredCard>
  )
}
