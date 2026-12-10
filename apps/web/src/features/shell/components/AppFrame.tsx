'use client'

import type { CurrentUser, StoreChoices } from '@kimhuyhoang/shared'
import { Menu, PanelLeftClose, PanelLeftOpen } from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useState, type ReactNode } from 'react'
import { cn } from '../../../components/ui/cn'
import { IconButton } from '../../../components/ui/icon-button'
import { Sheet } from '../../../components/ui/sheet'
import { Tooltip } from '../../../components/ui/tooltip'
import { t } from '../../../i18n/vi'
import { LogoutButton } from '../../auth/components/LogoutButton'
import { StoreSwitcher } from '../../stores/components/StoreSwitcher'
import { ACCOUNT_PATH, canOpen, normalizePath } from '../nav'
import { useSidebarCollapsed } from '../use-sidebar-collapsed'
import { CommandPalette } from './CommandPalette'
import { NavMenu } from './NavMenu'

interface AppFrameProps {
  user: CurrentUser
  choices: StoreChoices
  children: ReactNode
}

/** Chữ cái đầu của tên (tên gọi ở cuối, theo cách viết tên tiếng Việt). */
const initialOf = (fullName: string) => fullName.trim().split(/\s+/).at(-1)?.charAt(0).toUpperCase() ?? ''

function Logo({ collapsed }: Readonly<{ collapsed: boolean }>) {
  return collapsed ? (
    <Image src="/logo-mark.png" alt={t.appName} width={32} height={32} className="size-8" />
  ) : (
    <Image src="/logo.png" alt={t.appName} width={123} height={32} className="h-8 w-auto" />
  )
}

/** Máy tính: thanh bên cố định, thu gọn được. Máy tính bảng và điện thoại: menu trượt. */
function Sidebar({ role }: Readonly<{ role: CurrentUser['role'] }>) {
  const [collapsed, toggle] = useSidebarCollapsed()
  const label = collapsed ? t.nav.expand : t.nav.collapse
  return (
    <aside
      className={cn(
        'sticky top-0 hidden h-dvh flex-col border-r border-line bg-surface lg:flex',
        collapsed ? 'w-16' : 'w-64',
      )}
    >
      <Link
        href="/"
        className={cn(
          'flex h-14 shrink-0 items-center border-b border-line focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand',
          collapsed ? 'justify-center' : 'px-5',
        )}
      >
        <Logo collapsed={collapsed} />
      </Link>
      {/* Thu gọn: không cuộn, để tooltip tên mục không bị cắt. */}
      <div className={cn('flex-1 px-3 py-4', !collapsed && 'overflow-y-auto')}>
        <NavMenu role={role} collapsed={collapsed} />
      </div>
      <div className={cn('border-t border-line p-3', collapsed && 'flex justify-center')}>
        <Tooltip content={label} side="right">
          <IconButton icon={collapsed ? PanelLeftOpen : PanelLeftClose} aria-label={label} onClick={toggle} />
        </Tooltip>
      </div>
    </aside>
  )
}

function MobileMenu({ role }: Readonly<{ role: CurrentUser['role'] }>) {
  const [open, setOpen] = useState(false)
  return (
    <div className="lg:hidden">
      <Sheet
        title={t.appName}
        open={open}
        onOpenChange={setOpen}
        trigger={<IconButton icon={Menu} variant="outline" aria-label={t.nav.open} />}
      >
        <NavMenu
          role={role}
          onNavigate={() => {
            setOpen(false)
          }}
        />
      </Sheet>
    </div>
  )
}

function AccountLink({ user }: Readonly<{ user: CurrentUser }>) {
  return (
    <Link
      href={ACCOUNT_PATH}
      className="flex h-10 items-center gap-2.5 rounded-md px-1.5 hover:bg-fill focus-visible:outline-2 focus-visible:outline-brand touch:h-11"
    >
      <span
        aria-hidden
        className="flex size-8 shrink-0 items-center justify-center rounded-full bg-brand text-sm font-semibold text-on-brand"
      >
        {initialOf(user.fullName)}
      </span>
      <span className="sr-only">{t.account.title}</span>
      <span className="hidden text-left text-sm leading-tight sm:block">
        <span className="block max-w-40 truncate font-medium">{user.fullName}</span>
        <span className="text-xs text-muted">{t.auth.roles[user.role]}</span>
      </span>
    </Link>
  )
}

export function AppFrame({ user, choices, children }: Readonly<AppFrameProps>) {
  const path = normalizePath(usePathname())

  return (
    <div className="min-h-dvh lg:flex">
      <Sidebar role={user.role} />
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center gap-3 border-b border-line bg-surface/95 px-4 backdrop-blur lg:px-6">
          <MobileMenu role={user.role} />
          <div className="min-w-0 flex-1 sm:flex-none">
            <StoreSwitcher {...choices} />
          </div>
          <div className="hidden flex-1 justify-center md:flex">
            <CommandPalette role={user.role} />
          </div>
          <div className="flex items-center gap-1">
            <AccountLink user={user} />
            <LogoutButton compact />
          </div>
        </header>
        {/* Đổi cửa hàng thì dựng lại trang, không giữ state của cửa hàng cũ. */}
        <main
          key={choices.currentStoreId}
          className="mx-auto flex w-full max-w-screen-2xl flex-col gap-6 p-4 sm:p-6"
        >
          {canOpen(user.role, path) ? children : <p role="alert">{t.pages.forbidden}</p>}
        </main>
      </div>
    </div>
  )
}
