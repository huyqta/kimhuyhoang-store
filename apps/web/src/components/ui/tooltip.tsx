import type { ReactNode } from 'react'
import { cn } from './cn'

const SIDES = {
  right: 'top-1/2 left-full ml-2 -translate-y-1/2',
  bottom: 'top-full right-0 mt-2',
}

interface TooltipProps {
  content: string
  side?: keyof typeof SIDES
  /** Phần tử nhận focus/hover; phải tự có tên – tooltip chỉ là gợi ý nhìn thấy, trình đọc màn hình bỏ qua. */
  children: ReactNode
}

/**
 * Gợi ý ngắn khi rê chuột hoặc focus bằng bàn phím. Chỉ dùng CSS: không kéo thư viện định vị vào
 * JS ban đầu của mọi trang (ngân sách trong quality-gates.md). Vùng cha không được `overflow` cắt.
 */
export function Tooltip({ content, side = 'right', children }: Readonly<TooltipProps>) {
  return (
    <span className="group/tip relative flex">
      {children}
      <span
        aria-hidden
        className={cn(
          'pointer-events-none absolute z-50 rounded-md bg-ink px-2 py-1 text-xs font-medium whitespace-nowrap text-on-brand shadow-md',
          'opacity-0 transition-opacity delay-150 duration-150 motion-reduce:transition-none',
          'group-hover/tip:opacity-100 group-has-focus-visible/tip:opacity-100 touch:hidden',
          SIDES[side],
        )}
      >
        {content}
      </span>
    </span>
  )
}
