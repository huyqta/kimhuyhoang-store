'use client'

import * as Dialog from '@radix-ui/react-dialog'
import { X } from 'lucide-react'
import type { ReactElement, ReactNode } from 'react'
import { t } from '../../i18n/vi'
import { cn } from './cn'
import { IconButton } from './icon-button'

const PLACEMENTS = {
  left: 'inset-y-0 left-0 w-72 max-w-[85vw] border-r',
  right: 'inset-y-0 right-0 w-full max-w-2xl border-l',
  center: 'inset-x-3 top-1/2 mx-auto max-h-[90dvh] max-w-lg -translate-y-1/2 rounded-xl border',
}

interface SheetProps {
  title: string
  trigger: ReactElement
  open: boolean
  onOpenChange: (open: boolean) => void
  placement?: keyof typeof PLACEMENTS
  children: ReactNode
}

/** Bảng trượt từ trái, từ phải hoặc hộp thoại giữa màn hình; Radix lo giữ focus, phím Esc và khoá cuộn. */
export function Sheet({
  title,
  trigger,
  open,
  onOpenChange,
  placement = 'left',
  children,
}: Readonly<SheetProps>) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Trigger asChild>{trigger}</Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-overlay backdrop-blur-xs" />
        <Dialog.Content
          aria-describedby={undefined}
          className={cn(
            'fixed z-50 flex flex-col overflow-hidden border-line bg-surface shadow-2xl',
            PLACEMENTS[placement],
          )}
        >
          <div className="flex shrink-0 items-center justify-between gap-3 border-b border-line py-2 pr-2 pl-5">
            <Dialog.Title className="text-base font-semibold">{title}</Dialog.Title>
            <Dialog.Close asChild>
              <IconButton icon={X} aria-label={t.common.close} />
            </Dialog.Close>
          </div>
          <div className="flex flex-col gap-4 overflow-y-auto p-5">{children}</div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
