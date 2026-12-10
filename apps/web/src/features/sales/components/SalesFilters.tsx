'use client'

import { useState } from 'react'
import { Button } from '../../../components/ui/button'
import { LoadError } from '../../../components/ui/load-error'
import { SelectField } from '../../../components/ui/select-field'
import { t } from '../../../i18n/vi'
import { CustomerSearch } from '../../customers/components/CustomerSearch'
import { useCustomer } from '../../customers/queries'
import { useUsers } from '../../users/queries'

interface FilterProps {
  value: string | undefined
  onChange: (value: string | undefined) => void
}

/** Lọc theo người lập hoá đơn. Chỉ Admin: danh sách tài khoản không mở cho User. */
export function SellerFilter({ value, onChange }: Readonly<FilterProps>) {
  const { data, error, refetch } = useUsers()
  if (error) return <LoadError error={error} onRetry={() => void refetch()} />
  return (
    <SelectField
      label={t.salesHistory.seller}
      value={value ?? ''}
      onChange={(event) => {
        onChange(event.target.value || undefined)
      }}
    >
      <option value="">{t.salesHistory.allSellers}</option>
      {data?.map((user) => (
        <option key={user.id} value={user.id}>
          {user.fullName}
        </option>
      ))}
    </SelectField>
  )
}

export function CustomerFilter({ value, onChange }: Readonly<FilterProps>) {
  const [text, setText] = useState('')
  const { data, error, refetch } = useCustomer(value ?? null)

  if (value) {
    return (
      <div className="flex items-center gap-2 self-end">
        {error && <LoadError error={error} onRetry={() => void refetch()} />}
        {data && <span className="text-sm font-medium">{t.salesHistory.customerFilter(data.name)}</span>}
        <Button
          variant="outline"
          onClick={() => {
            onChange(undefined)
          }}
        >
          {t.salesHistory.clearCustomer}
        </Button>
      </div>
    )
  }
  return (
    <div className="w-full sm:w-64">
      <CustomerSearch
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
