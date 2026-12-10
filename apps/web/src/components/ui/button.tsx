import type { ComponentProps } from 'react'
import { cn } from './cn'

const VARIANTS = {
  primary: 'bg-brand text-on-brand shadow-sm hover:bg-brand-hover active:bg-brand-hover',
  secondary: 'bg-brand-soft text-brand hover:bg-fill-strong',
  outline: 'border border-line-strong bg-surface text-ink shadow-xs hover:bg-fill',
  ghost: 'text-ink hover:bg-fill',
  danger: 'bg-danger text-on-brand shadow-sm hover:bg-danger/90',
}

// Máy tính: gọn (36px). Màn hình cảm ứng: tối thiểu 44px (docs/conventions/ui.md §3).
const SIZES = {
  md: 'h-9 px-3.5 touch:h-11 touch:px-4',
  sm: 'h-8 px-2.5 text-xs touch:h-11',
  icon: 'size-9 touch:size-11',
}

export type ButtonVariant = keyof typeof VARIANTS

type ButtonProps = ComponentProps<'button'> & { variant?: ButtonVariant; size?: keyof typeof SIZES }

/** Lớp chung để `Link` trông như nút (không lồng `<button>` trong `<a>`). */
export const buttonClass = (variant: ButtonVariant = 'primary', size: keyof typeof SIZES = 'md') =>
  cn(
    'inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-md text-sm font-medium whitespace-nowrap',
    'transition-colors duration-150 motion-reduce:transition-none',
    'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand',
    'disabled:pointer-events-none disabled:opacity-55',
    VARIANTS[variant],
    SIZES[size],
  )

export function Button({ variant, size, type = 'button', className, ...props }: ButtonProps) {
  return <button type={type} className={cn(buttonClass(variant, size), className)} {...props} />
}
