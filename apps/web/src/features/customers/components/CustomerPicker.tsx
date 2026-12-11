'use client'

import { type Customer, formatMoney, normalizePhone } from '@kimhuyhoang/shared'
import { useState } from 'react'
import { Button } from '../../../components/ui/button'
import { FormDialog } from '../../../components/ui/form-dialog'
import { t } from '../../../i18n/vi'
import { CustomerSearch } from './CustomerSearch'
import { CreateCustomerForm } from './LazyCustomerForms'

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
        <p className="text-sm text-muted">{details.join(' · ')}</p>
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

  return (
    <div className="flex flex-col items-start gap-2">
      <p className="text-sm text-muted">{t.customers.walkIn}</p>
      <CustomerSearch text={text} onTextChange={setText} onPick={onPick} />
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
