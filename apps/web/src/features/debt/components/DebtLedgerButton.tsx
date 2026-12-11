'use client'

import { type Customer, formatMoney } from '@kimhuyhoang/shared'
import { useState } from 'react'
import { Sheet } from '../../../components/ui/sheet'
import { t } from '../../../i18n/vi'
import { DebtLedger } from './DebtLedger'

/** Tên khách trong bảng; bấm vào thì mở sổ công nợ ở ngăn bên phải. */
export function DebtLedgerButton({ customer }: Readonly<{ customer: Customer }>) {
  const [open, setOpen] = useState(false)
  return (
    <Sheet
      title={t.debt.ledgerTitle(customer.name)}
      placement="right"
      open={open}
      onOpenChange={setOpen}
      trigger={
        <button
          type="button"
          aria-label={t.debt.openLedger(customer.name)}
          className="cursor-pointer text-left font-medium break-words text-brand underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-brand touch:min-h-11"
        >
          {customer.name}
        </button>
      }
    >
      <p className="text-lg font-semibold">{t.customers.debtOf(formatMoney(customer.debtBalance))}</p>
      <DebtLedger customerId={customer.id} />
    </Sheet>
  )
}
