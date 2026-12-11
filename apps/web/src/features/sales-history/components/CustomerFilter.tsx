'use client'

import { useState } from 'react'
import { Button } from '../../../components/ui/button'
import { LoadError } from '../../../components/ui/load-error'
import { t } from '../../../i18n/vi'
import { CustomerSearch } from '../../customers/components/CustomerSearch'
import { useCustomer } from '../../customers/queries'

interface CustomerFilterProps {
  value: string | undefined
  onChange: (customerId: string | undefined) => void
}

/** Khách đang lọc. Nút bỏ chọn luôn có, kể cả khi không tải được tên, để không kẹt bộ lọc. */
function Picked({ id, onClear }: Readonly<{ id: string; onClear: () => void }>) {
  const { data, error, refetch } = useCustomer(id)
  return (
    <div className="flex flex-wrap items-center gap-2">
      {data && <span className="text-sm font-medium">{t.salesHistory.customerFilter(data.name)}</span>}
      {!data && !error && (
        <span role="status" className="text-sm text-muted">
          {t.common.loading}
        </span>
      )}
      {error && <LoadError error={error} onRetry={() => void refetch()} />}
      <Button variant="outline" onClick={onClear}>
        {t.customers.clear}
      </Button>
    </div>
  )
}

/** F6: lọc hoá đơn theo khách, gõ để tìm. */
export function CustomerFilter({ value, onChange }: Readonly<CustomerFilterProps>) {
  const [text, setText] = useState('')

  if (value) {
    return (
      <Picked
        id={value}
        onClear={() => {
          onChange(undefined)
        }}
      />
    )
  }
  return (
    <div className="w-full sm:w-80">
      <CustomerSearch
        floating
        text={text}
        onTextChange={setText}
        onPick={(customer) => {
          setText('')
          onChange(customer.id)
        }}
      />
    </div>
  )
}
