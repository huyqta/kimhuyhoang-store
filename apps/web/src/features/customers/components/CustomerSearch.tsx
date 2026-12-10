'use client'

import type { Customer } from '@kimhuyhoang/shared'
import { LoadError } from '../../../components/ui/load-error'
import { Loading } from '../../../components/ui/loading'
import { t } from '../../../i18n/vi'
import { useDebounced } from '../../../lib/use-debounced'
import { useCustomers } from '../queries'
import { CustomerSearchField } from './CustomerSearchField'

interface CustomerSearchProps {
  text: string
  onTextChange: (text: string) => void
  onPick: (customer: Customer) => void
}

/** Ô tìm khách và danh sách khớp; Enter chọn khi chỉ có một kết quả. */
export function CustomerSearch({ text, onTextChange, onPick }: Readonly<CustomerSearchProps>) {
  const q = useDebounced(text.trim())
  const { data, error, refetch, isPlaceholderData } = useCustomers(q, { enabled: q !== '' })
  const found = data?.pages[0]?.items ?? []

  return (
    <div className="flex w-full flex-col items-start gap-2">
      <div className="w-full">
        <CustomerSearchField
          value={text}
          onChange={onTextChange}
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
        <ul aria-label={t.customers.list} className="w-full divide-y divide-line border-y border-line">
          {found.length === 0 && <li className="py-2 text-sm text-muted">{t.customers.noResults}</li>}
          {found.map((customer) => (
            <li key={customer.id}>
              <button
                type="button"
                aria-label={t.customers.pick(customer.name)}
                className="flex min-h-11 w-full items-baseline gap-3 py-2 text-left hover:bg-fill"
                onClick={() => {
                  onPick(customer)
                }}
              >
                <span className="font-medium">{customer.name}</span>
                <span className="text-sm text-muted">{customer.phone}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
