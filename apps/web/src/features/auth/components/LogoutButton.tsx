'use client'

import { LogOut } from 'lucide-react'
import { Button } from '../../../components/ui/button'
import { cn } from '../../../components/ui/cn'
import { ErrorAlert } from '../../../components/ui/error-alert'
import { t } from '../../../i18n/vi'
import { errorMessage } from '../../../lib/api/errors'
import { useLogout } from '../queries'

/** `compact`: màn hình hẹp chỉ hiện biểu tượng (chữ vẫn là tên của nút). */
export function LogoutButton({ compact = false }: Readonly<{ compact?: boolean }>) {
  const logout = useLogout()
  return (
    <div className="flex flex-col gap-2">
      <Button
        variant="outline"
        disabled={logout.isPending}
        onClick={() => {
          logout.mutate()
        }}
      >
        <LogOut aria-hidden className="size-4" />
        <span className={cn(compact && 'sr-only sm:not-sr-only')}>{t.auth.logout}</span>
      </Button>
      {logout.isError && <ErrorAlert message={errorMessage(logout.error)} />}
    </div>
  )
}
