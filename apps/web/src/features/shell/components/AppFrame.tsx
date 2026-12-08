'use client'

import type { CurrentUser, StoreChoices } from '@kimhuyhoang/shared'
import { Menu, UserRound } from 'lucide-react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useState, type ReactNode } from 'react'
import { Button } from '../../../components/ui/button'
import { Sheet } from '../../../components/ui/sheet'
import { t } from '../../../i18n/vi'
import { LogoutButton } from '../../auth/components/LogoutButton'
import { StoreSwitcher } from '../../stores/components/StoreSwitcher'
import { ACCOUNT_PATH, canOpen, normalizePath } from '../nav'
import { NavMenu } from './NavMenu'

interface AppFrameProps {
  user: CurrentUser
  choices: StoreChoices
  children: ReactNode
}

/** Máy tính: menu cố định bên trái. Máy tính bảng và điện thoại: menu trượt. */
export function AppFrame({ user, choices, children }: Readonly<AppFrameProps>) {
  const [menuOpen, setMenuOpen] = useState(false)
  const path = normalizePath(usePathname())

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[16rem_1fr]">
      <aside className="hidden border-r border-ink/10 p-4 lg:block">
        <p className="mb-4 px-3 text-lg font-bold text-accent">{t.appName}</p>
        <NavMenu role={user.role} />
      </aside>
      <div className="flex min-w-0 flex-col">
        <header className="flex flex-wrap items-center gap-3 border-b border-ink/10 px-4 py-2">
          <div className="lg:hidden">
            <Sheet
              title={t.appName}
              open={menuOpen}
              onOpenChange={setMenuOpen}
              trigger={
                <Button variant="outline" aria-label={t.nav.open} className="min-w-11 px-0">
                  <Menu aria-hidden className="size-5" />
                </Button>
              }
            >
              <NavMenu
                role={user.role}
                onNavigate={() => {
                  setMenuOpen(false)
                }}
              />
            </Sheet>
          </div>
          <div className="min-w-0 flex-1">
            <StoreSwitcher {...choices} />
          </div>
          <Link
            href={ACCOUNT_PATH}
            className="flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-md px-2 hover:bg-ink/5"
          >
            <UserRound aria-hidden className="size-5 shrink-0" />
            <span className="sr-only">{t.account.title}</span>
            <span className="hidden text-sm leading-tight sm:block">
              <span className="block font-medium">{user.fullName}</span>
              <span className="text-ink/60">{t.auth.roles[user.role]}</span>
            </span>
          </Link>
          <LogoutButton compact />
        </header>
        {/* Đổi cửa hàng thì dựng lại trang, không giữ state của cửa hàng cũ. */}
        <main key={choices.currentStoreId} className="p-4 lg:p-6">
          {canOpen(user.role, path) ? children : <p role="alert">{t.pages.forbidden}</p>}
        </main>
      </div>
    </div>
  )
}
