import { useId } from 'react'

interface SwitchProps {
  label: string
  checked: boolean
  onChange: (checked: boolean) => void
}

/** Bật / tắt một cách xem; đổi là có tác dụng ngay, không cần nút lưu. */
export function Switch({ label, checked, onChange }: Readonly<SwitchProps>) {
  const labelId = useId()
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-labelledby={labelId}
      onClick={() => {
        onChange(!checked)
      }}
      className="group inline-flex h-9 cursor-pointer items-center gap-2 rounded-md text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand touch:h-11"
    >
      <span
        aria-hidden
        className="flex h-5 w-9 shrink-0 items-center rounded-full bg-line-strong px-0.5 group-hover:opacity-80 group-aria-checked:bg-brand"
      >
        <span className="size-4 rounded-full bg-surface shadow-sm transition-transform duration-150 group-aria-checked:translate-x-4 motion-reduce:transition-none" />
      </span>
      <span id={labelId}>{label}</span>
    </button>
  )
}
