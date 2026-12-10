import type { ReactNode } from 'react'
import { cn } from './cn'

const TONES = {
  neutral: 'bg-fill text-muted ring-line-strong',
  brand: 'bg-brand-soft text-brand ring-brand/20',
  success: 'bg-success-soft text-success ring-success/20',
  warning: 'bg-warning-soft text-warning ring-warning/25',
  danger: 'bg-danger-soft text-danger ring-danger/20',
  info: 'bg-info-soft text-info ring-info/20',
}

type BadgeTone = keyof typeof TONES

interface BadgeProps {
  tone?: BadgeTone
  className?: string
  children: ReactNode
}

/** Nhãn trạng thái; màu theo bảng trạng thái trong docs/conventions/ui.md §1. */
export function Badge({ tone = 'neutral', className, children }: Readonly<BadgeProps>) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap ring-1 ring-inset',
        TONES[tone],
        className,
      )}
    >
      {children}
    </span>
  )
}
