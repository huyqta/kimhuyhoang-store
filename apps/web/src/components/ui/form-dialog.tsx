'use client'

import { useState, type ReactElement, type ReactNode } from 'react'
import { Sheet } from './sheet'

interface FormDialogProps {
  title: string
  trigger: ReactElement
  /** Cho nơi gọi biết lúc hộp thoại mở và đóng. */
  onOpenChange?: ((open: boolean) => void) | undefined
  /** `hold(true)` giữ hộp thoại mở (đang gửi dở) cho tới khi `hold(false)`. */
  children: (close: () => void, hold: (held: boolean) => void) => ReactNode
}

/** Hộp thoại tự giữ trạng thái mở. Nội dung dựng lại mỗi lần mở, nên form và lỗi cũ không còn. */
export function FormDialog({ title, trigger, onOpenChange, children }: Readonly<FormDialogProps>) {
  const [open, setOpen] = useState(false)
  const [held, setHeld] = useState(false)
  const change = (next: boolean) => {
    setOpen(next)
    onOpenChange?.(next)
  }
  return (
    <Sheet
      title={title}
      trigger={trigger}
      placement="center"
      open={open}
      onOpenChange={(next) => {
        if (next || !held) change(next)
      }}
    >
      {children(() => {
        change(false)
      }, setHeld)}
    </Sheet>
  )
}
