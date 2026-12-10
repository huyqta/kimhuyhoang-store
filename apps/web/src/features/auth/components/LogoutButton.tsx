'use client'

import { LogOut } from 'lucide-react'
import { Button } from '../../../components/ui/button'
import { ErrorAlert } from '../../../components/ui/error-alert'
import { IconButton } from '../../../components/ui/icon-button'
import { Tooltip } from '../../../components/ui/tooltip'
import { t } from '../../../i18n/vi'
import { errorMessage } from '../../../lib/api/errors'
import { useLogout } from '../queries'

/** `compact`: nút biểu tượng trên thanh trên cùng (chữ vẫn là tên của nút). */
export function LogoutButton({ compact = false }: Readonly<{ compact?: boolean }>) {
  const logout = useLogout()
  const onClick = () => {
    logout.mutate()
  }
  return (
    <div className="flex flex-col gap-2">
      {compact ? (
        <Tooltip content={t.auth.logout} side="bottom">
          <IconButton
            icon={LogOut}
            aria-label={t.auth.logout}
            disabled={logout.isPending}
            onClick={onClick}
          />
        </Tooltip>
      ) : (
        <Button variant="outline" disabled={logout.isPending} onClick={onClick}>
          <LogOut aria-hidden className="size-4" />
          {t.auth.logout}
        </Button>
      )}
      {logout.isError && <ErrorAlert message={errorMessage(logout.error)} />}
    </div>
  )
}
