import { useId, type ComponentProps } from 'react'
import { cn } from './cn'
import { fieldClass, labelClass } from './field'

type TextFieldProps = ComponentProps<'input'> & {
  label: string
  /** Lớp thêm cho nhãn, ví dụ ẩn nhãn khi lưới đã có tiêu đề cột. */
  labelClassName?: string
  error?: string | undefined
}

/** Ô nhập có nhãn; lỗi gắn với ô qua `aria-describedby`. */
export function TextField({ label, labelClassName, error, className, ...props }: TextFieldProps) {
  const id = useId()
  const errorId = `${id}-error`
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className={cn(labelClass, labelClassName)}>
        {label}
      </label>
      <input
        id={id}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? errorId : undefined}
        className={cn(fieldClass, className)}
        {...props}
      />
      {error && (
        <p id={errorId} className="text-xs font-medium text-danger">
          {error}
        </p>
      )}
    </div>
  )
}
