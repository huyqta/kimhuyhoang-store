'use client'

import * as Radix from '@radix-ui/react-dropdown-menu'
import { Check, Circle } from 'lucide-react'
import type { ReactElement, ReactNode } from 'react'

const ITEM =
  'flex h-8 cursor-pointer items-center gap-2 rounded-md pr-3 pl-2 text-sm outline-none select-none data-highlighted:bg-fill touch:h-11'

interface DropdownMenuProps {
  trigger: ReactElement
  /** Tên của menu cho trình đọc màn hình. */
  label: string
  children: ReactNode
}

/** Menu thả xuống; Radix lo điều hướng phím mũi tên, Esc và trả focus. */
export function DropdownMenu({ trigger, label, children }: Readonly<DropdownMenuProps>) {
  return (
    <Radix.Root>
      <Radix.Trigger asChild>{trigger}</Radix.Trigger>
      <Radix.Portal>
        <Radix.Content
          aria-label={label}
          align="end"
          sideOffset={6}
          className="z-50 min-w-48 rounded-lg border border-line bg-surface p-1 shadow-lg"
        >
          {children}
        </Radix.Content>
      </Radix.Portal>
    </Radix.Root>
  )
}

interface CheckItemProps {
  checked: boolean
  onCheckedChange: (checked: boolean) => void
  children: ReactNode
}

export function DropdownCheckItem({ checked, onCheckedChange, children }: Readonly<CheckItemProps>) {
  return (
    <Radix.CheckboxItem
      checked={checked}
      onCheckedChange={onCheckedChange}
      // Giữ menu mở để bật/tắt nhiều cột liền nhau.
      onSelect={(event) => {
        event.preventDefault()
      }}
      className={ITEM}
    >
      <span className="flex size-4 items-center justify-center">
        <Radix.ItemIndicator>
          <Check aria-hidden className="size-4 text-brand" />
        </Radix.ItemIndicator>
      </span>
      {children}
    </Radix.CheckboxItem>
  )
}

interface RadioGroupProps {
  value: string
  onValueChange: (value: string) => void
  children: ReactNode
}

export function DropdownRadioGroup({ value, onValueChange, children }: Readonly<RadioGroupProps>) {
  return (
    <Radix.RadioGroup value={value} onValueChange={onValueChange}>
      {children}
    </Radix.RadioGroup>
  )
}

export function DropdownRadioItem({ value, children }: Readonly<{ value: string; children: ReactNode }>) {
  return (
    <Radix.RadioItem value={value} className={ITEM}>
      <span className="flex size-4 items-center justify-center">
        <Radix.ItemIndicator>
          <Circle aria-hidden className="size-2 fill-brand text-brand" />
        </Radix.ItemIndicator>
      </span>
      {children}
    </Radix.RadioItem>
  )
}
