import type { ComponentProps } from 'react'
import { cn } from './cn'

type CardProps = ComponentProps<'section'> & { title?: string }

/** Khối nội dung trên nền `surface`; có `title` thì là vùng có tên cho trình đọc màn hình. */
export function Card({ title, className, children, ...props }: CardProps) {
  return (
    <section
      aria-label={title}
      className={cn('rounded-lg border border-line bg-surface shadow-xs', className)}
      {...props}
    >
      {title && <h2 className="border-b border-line px-4 py-3 text-base font-semibold sm:px-5">{title}</h2>}
      <div className="flex flex-col gap-4 p-4 sm:p-5">{children}</div>
    </section>
  )
}
