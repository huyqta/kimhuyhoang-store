'use client'

import { type Customer, formatMoney, normalizePhone } from '@kimhuyhoang/shared'
import { useState } from 'react'
import { Button } from '../../../components/ui/button'
import { FormDialog } from '../../../components/ui/form-dialog'
import { LoadError } from '../../../components/ui/load-error'
import { Loading } from '../../../components/ui/loading'
import { t } from '../../../i18n/vi'
import { useDebounced } from '../../../lib/use-debounced'
import { useCustomers } from '../queries'
import { CreateCustomerForm } from './CustomerForms'
import { CustomerSearchField } from './CustomerSearchField'

interface PickerProps {
  /** `null`: khách lẻ. */
  value: Customer | null
  onChange: (customer: Customer | null) => void
}

function Selected({ customer, onClear }: Readonly<{ customer: Customer; onClear: () => void }>) {
  const details = [
    customer.phone,
    t.customers.debtOf(formatMoney(customer.debtBalance)),
    t.customers.debtLimitOf(formatMoney(customer.debtLimit)),
  ].filter(Boolean)
  return (
    <div className="flex items-center gap-3">
      <div className="min-w-0 flex-1 break-words">
        <p className="font-medium">{customer.name}</p>
        <p className="text-sm text-ink/70">{details.join(' · ')}</p>
      </div>
      <Button variant="outline" onClick={onClear}>
        {t.customers.clear}
      </Button>
    </div>
  )
}

/** Chữ đang tìm toàn số thì là số điện thoại, còn lại là tên. */
function prefill(typed: string) {
  const phone = normalizePhone(typed)
  return /^\d+$/.test(phone) ? { phone } : { name: typed }
}

function Search({ onPick }: Readonly<{ onPick: (customer: Customer) => void }>) {
  const [text, setText] = useState('')
  const q = useDebounced(text.trim())
  const { data, error, refetch, isPlaceholderData } = useCustomers(q, { enabled: q !== '' })
  const found = data?.pages[0]?.items ?? []

  return (
    <div className="flex flex-col items-start gap-2">
      <p className="text-sm text-ink/70">{t.customers.walkIn}</p>
      <div className="w-full">
        <CustomerSearchField
          value={text}
          onChange={setText}
          onKeyDown={(event) => {
            // Chỉ chọn khi kết quả đúng là của chữ đang gõ (không phải kết quả cũ đang giữ tạm)
            // và không phải đoán giữa nhiều khách.
            const current = q !== '' && q === text.trim() && !isPlaceholderData
            const [only, ...others] = found
            if (event.key === 'Enter' && current && only && others.length === 0) onPick(only)
          }}
        />
      </div>
      {error && <LoadError error={error} onRetry={() => void refetch()} />}
      {q !== '' && !data && !error && <Loading />}
      {q !== '' && data && (
        <ul aria-label={t.customers.list} className="w-full divide-y divide-ink/10 border-y border-ink/10">
          {found.length === 0 && <li className="py-2 text-sm text-ink/70">{t.customers.noResults}</li>}
          {found.map((customer) => (
            <li key={customer.id}>
              <button
                type="button"
                aria-label={t.customers.pick(customer.name)}
                className="flex min-h-11 w-full items-baseline gap-3 py-2 text-left hover:bg-ink/5"
                onClick={() => {
                  onPick(customer)
                }}
              >
                <span className="font-medium">{customer.name}</span>
                <span className="text-sm text-ink/70">{customer.phone}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <FormDialog
        title={t.customers.quickAdd}
        trigger={<Button variant="outline">{t.customers.quickAdd}</Button>}
      >
        {(close) => <CreateCustomerForm initial={prefill(text.trim())} onCreated={onPick} onDone={close} />}
      </FormDialog>
    </div>
  )
}

/** Chọn khách cho hoá đơn: tìm khách có sẵn hoặc thêm nhanh. */
export function CustomerPicker({ value, onChange }: Readonly<PickerProps>) {
  return (
    <section aria-label={t.customers.selected} className="flex flex-col gap-2">
      <h2 className="font-semibold">{t.customers.selected}</h2>
      {value ? (
        <Selected
          customer={value}
          onClear={() => {
            onChange(null)
          }}
        />
      ) : (
        <Search onPick={onChange} />
      )}
    </section>
  )
}
