'use client'

import type { CurrentUser } from '@kimhuyhoang/shared'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { cn } from '../../../components/ui/cn'
import { t } from '../../../i18n/vi'
import { isWithin, navFor, normalizePath } from '../nav'

interface NavMenuProps {
  role: CurrentUser['role']
  onNavigate?: () => void
}

export function NavMenu({ role, onNavigate }: Readonly<NavMenuProps>) {
  const path = normalizePath(usePathname())
  return (
    <nav aria-label={t.nav.label}>
      <ul className="flex flex-col gap-1">
        {navFor(role).map(({ href, label, icon: Icon }) => {
          const active = isWithin(path, href)
          return (
            <li key={href}>
              <Link
                href={href}
                {...(onNavigate && { onClick: onNavigate })}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'flex min-h-11 items-center gap-3 rounded-md px-3 text-sm font-medium',
                  active ? 'bg-accent text-white' : 'hover:bg-ink/5',
                )}
              >
                <Icon aria-hidden className="size-5 shrink-0" />
                {label}
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
