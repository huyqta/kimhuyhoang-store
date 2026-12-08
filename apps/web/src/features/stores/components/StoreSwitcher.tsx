'use client'

import type { StoreChoices } from '@kimhuyhoang/shared'
import { useId } from 'react'
import { ErrorAlert } from '../../../components/ui/error-alert'
import { t } from '../../../i18n/vi'
import { errorMessage } from '../../../lib/api/errors'
import { useSelectStore } from '../queries'

/** Tên cửa hàng đang làm việc; có từ hai cửa hàng thì đổi được ngay tại đây. */
export function StoreSwitcher({ items, currentStoreId }: Readonly<StoreChoices>) {
  const id = useId()
  const select = useSelectStore()
  const current = items.find((store) => store.id === currentStoreId)

  if (!current) return null
  if (items.length === 1) return <p className="truncate font-medium">{current.name}</p>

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
        className="min-h-11 max-w-full rounded-md border border-ink/30 bg-white px-2 font-medium"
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
