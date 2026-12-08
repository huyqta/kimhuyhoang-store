import { useId, type ComponentProps } from 'react'
import { cn } from './cn'

type TextFieldProps = ComponentProps<'input'> & { label: string; error?: string | undefined }

/** Ô nhập có nhãn; lỗi gắn với ô qua `aria-describedby`. */
export function TextField({ label, error, className, ...props }: TextFieldProps) {
  const id = useId()
  const errorId = `${id}-error`
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      <input
        id={id}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? errorId : undefined}
        className={cn(
          'min-h-11 rounded-md border border-ink/30 bg-white px-3 text-base',
          'focus-visible:outline-2 focus-visible:outline-accent aria-invalid:border-accent',
          className,
        )}
        {...props}
      />
      {error && (
        <p id={errorId} className="text-sm text-accent">
          {error}
        </p>
      )}
    </div>
  )
}
