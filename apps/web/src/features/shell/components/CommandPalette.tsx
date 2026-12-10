'use client'

import { type CurrentUser, normalizeVietnamese } from '@kimhuyhoang/shared'
import * as Dialog from '@radix-ui/react-dialog'
import { CornerDownLeft, Search } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useEffect, useId, useState, type KeyboardEvent } from 'react'
import { cn } from '../../../components/ui/cn'
import { t } from '../../../i18n/vi'
import { navFor, type NavItem } from '../nav'

const matches = (item: NavItem, query: string) =>
  normalizeVietnamese(`${item.label} ${t.nav.groups[item.group]}`).includes(normalizeVietnamese(query))

const isPaletteShortcut = (event: globalThis.KeyboardEvent) =>
  (event.ctrlKey || event.metaKey) && !event.shiftKey && !event.altKey && event.key.toLowerCase() === 'k'

/** Ctrl/⌘ + K: gõ tên để mở nhanh một chức năng (docs/conventions/ui.md §6). */
export function CommandPalette({ role }: Readonly<{ role: CurrentUser['role'] }>) {
  const router = useRouter()
  const id = useId()
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const results = navFor(role).filter((item) => matches(item, query.trim()))
  const current = results[Math.min(active, results.length - 1)]

  const optionId = (item: NavItem) => `${id}-${item.href}`

  // Focus ở ô nhập (mẫu activedescendant) nên phải tự cuộn tới dòng đang chọn.
  useEffect(() => {
    if (current) document.getElementById(optionId(current))?.scrollIntoView({ block: 'nearest' })
  })

  useEffect(() => {
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (!isPaletteShortcut(event)) return
      event.preventDefault()
      setOpen((wasOpen) => !wasOpen)
      // Mở hay đóng bằng phím tắt đều bắt đầu lại từ danh sách đầy đủ.
      setQuery('')
      setActive(0)
    }
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
    }
  }, [])

  const changeOpen = (next: boolean) => {
    setOpen(next)
    setQuery('')
    setActive(0)
  }
  const go = (item: NavItem) => {
    changeOpen(false)
    router.push(item.href)
  }
  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key]
    if (step && results.length > 0) {
      event.preventDefault()
      setActive((index) => (index + step + results.length) % results.length)
    }
    // Enter để chốt chữ của bộ gõ tiếng Việt không được chuyển trang.
    if (event.key === 'Enter' && !event.nativeEvent.isComposing && current) go(current)
  }

  return (
    <Dialog.Root open={open} onOpenChange={changeOpen}>
      <Dialog.Trigger
        className={cn(
          'flex h-9 w-full max-w-72 items-center gap-2 rounded-md border border-line bg-canvas px-3 text-sm text-subtle',
          'transition-colors duration-150 hover:border-line-strong hover:text-muted motion-reduce:transition-none',
          'focus-visible:outline-2 focus-visible:outline-brand touch:h-11',
        )}
      >
        <Search aria-hidden className="size-4 shrink-0" />
        <span className="flex-1 truncate text-left">{t.nav.search}</span>
        <kbd className="hidden rounded border border-line bg-surface px-1.5 font-sans text-xs text-muted md:inline">
          {t.nav.searchShortcut}
        </kbd>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-overlay backdrop-blur-xs" />
        <Dialog.Content
          aria-describedby={undefined}
          className="fixed inset-x-3 top-24 z-50 mx-auto max-w-xl overflow-hidden rounded-xl border border-line bg-surface shadow-2xl"
        >
          <Dialog.Title className="sr-only">{t.nav.palette}</Dialog.Title>
          <div className="flex items-center gap-3 border-b border-line px-4">
            <Search aria-hidden className="size-4.5 shrink-0 text-subtle" />
            <input
              role="combobox"
              aria-label={t.nav.paletteInput}
              aria-expanded
              aria-controls={`${id}-list`}
              aria-activedescendant={current ? optionId(current) : undefined}
              autoComplete="off"
              value={query}
              onChange={(event) => {
                setQuery(event.target.value)
                setActive(0)
              }}
              onKeyDown={onKeyDown}
              placeholder={t.nav.search}
              className="h-12 flex-1 bg-transparent text-base outline-none placeholder:text-subtle"
            />
          </div>
          <div
            id={`${id}-list`}
            role="listbox"
            aria-label={t.nav.palette}
            className="max-h-80 overflow-y-auto p-2"
          >
            {results.map((item) => {
              const { href, label, icon: Icon } = item
              const selected = item === current
              return (
                <div
                  key={href}
                  id={optionId(item)}
                  role="option"
                  // Bấm chuột làm dòng nhận focus; khi đó Enter phải chạy được trên chính dòng ấy.
                  tabIndex={-1}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') go(item)
                  }}
                  aria-selected={selected}
                  onMouseEnter={() => {
                    setActive(results.indexOf(item))
                  }}
                  onClick={() => {
                    go(item)
                  }}
                  className={cn(
                    'flex h-10 cursor-pointer items-center gap-3 rounded-md px-3 text-sm',
                    selected ? 'bg-brand-soft text-brand' : 'text-ink',
                  )}
                >
                  <Icon aria-hidden className="size-4.5 shrink-0" />
                  <span className="flex-1 truncate">{label}</span>
                  <span className="text-xs text-subtle">{t.nav.groups[item.group]}</span>
                  {selected && <CornerDownLeft aria-hidden className="size-3.5" />}
                </div>
              )
            })}
            {results.length === 0 && (
              <p className="px-3 py-6 text-center text-sm text-muted">{t.nav.paletteEmpty}</p>
            )}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
