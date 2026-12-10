'use client'

import type { StoreChoices } from '@kimhuyhoang/shared'
import { Store } from 'lucide-react'
import { useId } from 'react'
import { cn } from '../../../components/ui/cn'
import { ErrorAlert } from '../../../components/ui/error-alert'
import { fieldClass } from '../../../components/ui/field'
import { t } from '../../../i18n/vi'
import { errorMessage } from '../../../lib/api/errors'
import { useSelectStore } from '../queries'

/** Tên cửa hàng đang làm việc; có từ hai cửa hàng thì đổi được ngay tại đây. */
export function StoreSwitcher({ items, currentStoreId }: Readonly<StoreChoices>) {
  const id = useId()
  const select = useSelectStore()
  const current = items.find((store) => store.id === currentStoreId)

  if (!current) return null
  if (items.length === 1) {
    return (
      <p className="flex min-w-0 items-center gap-2 font-medium">
        <Store aria-hidden className="size-4 shrink-0 text-brand-accent" />
        <span className="truncate">{current.name}</span>
      </p>
    )
  }

  return (
    <div className="flex min-w-0 flex-col gap-1">
      <label htmlFor={id} className="sr-only">
        {t.stores.current}
      </label>
      <select
        id={id}
        value={current.id}
        disabled={select.isPending}
        onChange={(event) => {
          select.mutate(event.target.value)
        }}
        className={cn(fieldClass, 'max-w-64 cursor-pointer font-medium')}
      >
        {items.map((store) => (
          <option key={store.id} value={store.id}>
            {store.name}
          </option>
        ))}
      </select>
      {select.isError && <ErrorAlert message={errorMessage(select.error)} />}
    </div>
  )
}
