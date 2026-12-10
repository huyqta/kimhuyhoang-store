import { useId, type ComponentProps } from 'react'
import { cn } from './cn'
import { fieldClass, labelClass } from './field'

type SelectFieldProps = ComponentProps<'select'> & { label: string }

/** Ô chọn có nhãn. */
export function SelectField({ label, className, ...props }: SelectFieldProps) {
  const id = useId()
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className={labelClass}>
        {label}
      </label>
      <select id={id} className={cn(fieldClass, 'cursor-pointer pr-8', className)} {...props} />
    </div>
  )
}
