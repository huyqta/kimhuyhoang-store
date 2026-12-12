import { useId, type ComponentProps } from 'react'
import { cn } from './cn'
import { fieldClass, labelClass } from './field'

type TextareaFieldProps = ComponentProps<'textarea'> & {
  label: string
  /** Gợi ý dưới ô, gắn với ô qua `aria-describedby`. */
  hint?: string
}

/** Ô nhập nhiều dòng có nhãn. */
export function TextareaField({ label, hint, className, ...props }: TextareaFieldProps) {
  const id = useId()
  const hintId = `${id}-hint`
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className={labelClass}>
        {label}
      </label>
      <textarea
        id={id}
        aria-describedby={hint ? hintId : undefined}
        className={cn(fieldClass, 'h-auto py-2 touch:h-auto', className)}
        {...props}
      />
      {hint && (
        <p id={hintId} className="text-xs text-muted">
          {hint}
        </p>
      )}
    </div>
  )
}
