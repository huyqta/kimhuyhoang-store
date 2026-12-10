'use client'

import type { CurrentUser } from '@kimhuyhoang/shared'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useId } from 'react'
import { cn } from '../../../components/ui/cn'
import { Tooltip } from '../../../components/ui/tooltip'
import { t } from '../../../i18n/vi'
import { isWithin, type NavItem, navGroupsFor, normalizePath } from '../nav'

interface NavMenuProps {
  role: CurrentUser['role']
  /** Thanh bên thu gọn: chỉ còn biểu tượng, tên hiện trong tooltip (vẫn là tên của liên kết). */
  collapsed?: boolean
  onNavigate?: () => void
}

function NavLink({
  item,
  active,
  collapsed,
  onNavigate,
}: Readonly<{ item: NavItem; active: boolean; collapsed: boolean; onNavigate?: () => void }>) {
  const { href, label, icon: Icon } = item
  const link = (
    <Link
      href={href}
      {...(onNavigate && { onClick: onNavigate })}
      aria-current={active ? 'page' : undefined}
      className={cn(
        'group relative flex h-9 w-full items-center gap-3 rounded-md px-2.5 text-sm font-medium touch:h-11',
        'transition-colors duration-150 motion-reduce:transition-none',
        'focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand',
        active ? 'bg-brand-soft text-brand' : 'text-muted hover:bg-fill hover:text-ink',
        collapsed && 'justify-center px-0',
      )}
    >
      {/* Vạch đỏ cam đánh dấu mục đang mở – điểm nhấn thương hiệu. */}
      {active && (
        <span aria-hidden className="absolute inset-y-1.5 -left-3 w-1 rounded-r-full bg-brand-accent" />
      )}
      <Icon
        aria-hidden
        className={cn('size-4.5 shrink-0', active ? 'text-brand' : 'text-subtle group-hover:text-ink')}
      />
      <span className={cn('truncate', collapsed && 'sr-only')}>{label}</span>
    </Link>
  )
  return collapsed ? (
    <Tooltip content={label} side="right">
      {link}
    </Tooltip>
  ) : (
    link
  )
}

export function NavMenu({ role, collapsed = false, onNavigate }: Readonly<NavMenuProps>) {
  const path = normalizePath(usePathname())
  const id = useId()
  return (
    <nav aria-label={t.nav.label} className="flex flex-col gap-5">
      {navGroupsFor(role).map(({ group, label, items }) => (
        <div key={group} className="flex flex-col gap-1">
          <p
            id={`${id}-${group}`}
            className={cn(
              'px-2.5 text-xs font-semibold tracking-wide text-subtle uppercase',
              collapsed && 'sr-only',
            )}
          >
            {label}
          </p>
          <ul aria-labelledby={`${id}-${group}`} className="flex flex-col gap-0.5">
            {items.map((item) => (
              <li key={item.href}>
                <NavLink
                  item={item}
                  active={isWithin(path, item.href)}
                  collapsed={collapsed}
                  {...(onNavigate && { onNavigate })}
                />
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  )
}
