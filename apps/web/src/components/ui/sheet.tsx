'use client'

import * as Dialog from '@radix-ui/react-dialog'
import { X } from 'lucide-react'
import type { ReactElement, ReactNode } from 'react'
import { t } from '../../i18n/vi'
import { Button } from './button'
import { cn } from './cn'

const PLACEMENTS = {
  left: 'inset-y-0 left-0 w-72 max-w-[85vw]',
  center: 'top-1/2 left-1/2 max-h-[90dvh] w-[min(24rem,92vw)] -translate-x-1/2 -translate-y-1/2 rounded-lg',
}

interface SheetProps {
  title: string
  trigger: ReactElement
  open: boolean
  onOpenChange: (open: boolean) => void
  placement?: keyof typeof PLACEMENTS
  children: ReactNode
}

/** Bảng trượt từ trái hoặc hộp thoại giữa màn hình; Radix lo giữ focus, phím Esc và khoá cuộn. */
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
        <Dialog.Overlay className="fixed inset-0 bg-ink/40" />
        <Dialog.Content
          aria-describedby={undefined}
          className={cn(
            'fixed flex flex-col gap-3 overflow-y-auto bg-surface p-4 shadow-xl',
            PLACEMENTS[placement],
          )}
        >
          <div className="flex items-center justify-between">
            <Dialog.Title className="text-lg font-bold text-accent">{title}</Dialog.Title>
            <Dialog.Close asChild>
              <Button variant="ghost" aria-label={t.common.close} className="min-w-11 px-0">
                <X aria-hidden className="size-5" />
              </Button>
            </Dialog.Close>
          </div>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
