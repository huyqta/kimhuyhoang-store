import { useId, type ComponentProps } from 'react'
import { cn } from './cn'

type SelectFieldProps = ComponentProps<'select'> & { label: string }

/** Ô chọn có nhãn. */
export function SelectField({ label, className, ...props }: SelectFieldProps) {
  const id = useId()
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      <select
        id={id}
        className={cn(
          'min-h-11 rounded-md border border-ink/30 bg-white px-2 text-base',
          'focus-visible:outline-2 focus-visible:outline-accent',
          className,
        )}
        {...props}
      />
    </div>
  )
}
