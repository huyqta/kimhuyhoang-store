import { ChevronLeft } from 'lucide-react'
import Link from 'next/link'
import type { ReactNode } from 'react'

interface PageHeaderProps {
  title: string
  description?: string
  /** Trang cha, hiện thành đường dẫn nhỏ phía trên tiêu đề. */
  parent?: { href: string; label: string }
  /** Nút hành động chính của trang, đặt bên phải. */
  actions?: ReactNode
}

/** Đầu mỗi trang: nơi duy nhất có `<h1>` (docs/conventions/ui.md §4). */
export function PageHeader({ title, description, parent, actions }: Readonly<PageHeaderProps>) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
      <div className="flex min-w-0 flex-col gap-1">
        {parent && (
          <Link
            href={parent.href}
            className="-ml-1 inline-flex w-fit items-center gap-0.5 rounded-sm text-xs font-medium text-muted hover:text-brand focus-visible:outline-2 focus-visible:outline-brand touch:min-h-11"
          >
            <ChevronLeft aria-hidden className="size-3.5" />
            {parent.label}
          </Link>
        )}
        <h1 className="text-xl font-semibold tracking-tight text-ink sm:text-2xl">{title}</h1>
        {description && <p className="text-sm text-muted">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  )
}
