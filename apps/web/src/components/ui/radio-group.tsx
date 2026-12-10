import { useId } from 'react'

interface RadioGroupProps<T extends string> {
  /** Tên của nhóm, cho trình đọc màn hình. */
  label: string
  options: { value: T; label: string }[]
  value: T
  onChange: (value: T) => void
}

/** Chọn một trong vài lựa chọn ngắn, hiện hết trên một hàng. */
export function RadioGroup<T extends string>({
  label,
  options,
  value,
  onChange,
}: Readonly<RadioGroupProps<T>>) {
  const name = useId()
  return (
    <fieldset className="flex items-center gap-4">
      <legend className="sr-only">{label}</legend>
      {options.map((option) => (
        <label
          key={option.value}
          className="flex h-9 cursor-pointer items-center gap-2 font-medium touch:h-11"
        >
          <input
            type="radio"
            name={name}
            className="size-4 accent-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
            checked={value === option.value}
            onChange={() => {
              onChange(option.value)
            }}
          />
          {option.label}
        </label>
      ))}
    </fieldset>
  )
}
