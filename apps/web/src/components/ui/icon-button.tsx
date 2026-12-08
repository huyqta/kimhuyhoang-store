import type { LucideIcon } from 'lucide-react'
import type { ComponentProps } from 'react'
import { Button } from './button'

type IconButtonProps = ComponentProps<'button'> & { icon: LucideIcon; 'aria-label': string }

/** Nút chỉ có biểu tượng nên bắt buộc có `aria-label`. */
export function IconButton({ icon: Icon, ...props }: IconButtonProps) {
  return (
    <Button variant="ghost" className="min-w-11 px-0" {...props}>
      <Icon aria-hidden className="size-5" />
    </Button>
  )
}
