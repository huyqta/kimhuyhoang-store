import type { LucideIcon } from 'lucide-react'
import type { ComponentProps } from 'react'
import { Button } from './button'

type IconButtonProps = ComponentProps<typeof Button> & { icon: LucideIcon; 'aria-label': string }

/** Nút chỉ có biểu tượng nên bắt buộc có `aria-label`. */
export function IconButton({ icon: Icon, variant = 'ghost', ...props }: IconButtonProps) {
  return (
    <Button variant={variant} size="icon" {...props}>
      <Icon aria-hidden className="size-4.5" />
    </Button>
  )
}
