'use client'

import { type Customer, formatMoney } from '@kimhuyhoang/shared'
import { Pencil, Trash2 } from 'lucide-react'
import { Confirm } from '../../../components/ui/confirm'
import { FormDialog } from '../../../components/ui/form-dialog'
import { IconButton } from '../../../components/ui/icon-button'
import { t } from '../../../i18n/vi'
import { useDeleteCustomer } from '../queries'
import { EditCustomerForm } from './CustomerForms'

function DeleteConfirm({ customer, onDone }: Readonly<{ customer: Customer; onDone: () => void }>) {
  const remove = useDeleteCustomer(customer.id)
  return (
    <Confirm
      question={t.customers.removeConfirm(customer.name)}
      confirmLabel={t.common.delete}
      action={remove}
      onDone={onDone}
    />
  )
}

export function CustomerRow({ customer, canDelete }: Readonly<{ customer: Customer; canDelete: boolean }>) {
  const { name } = customer
  const details = [customer.code, customer.phone, customer.groupName, customer.address].filter(Boolean)
  const debt = [
    t.customers.debtOf(formatMoney(customer.debtBalance)),
    t.customers.debtLimitOf(formatMoney(customer.debtLimit)),
  ]

  return (
    <li className="flex min-h-16 items-center gap-2 py-2">
      <div className="min-w-0 flex-1 break-words">
        <p className="font-medium">{name}</p>
        <p className="text-sm text-ink/70">{details.join(' · ')}</p>
        <p className="text-sm">{debt.join(' · ')}</p>
        {customer.note && <p className="text-sm text-ink/70">{customer.note}</p>}
      </div>
      <div className="flex shrink-0">
        <FormDialog
          title={t.customers.editTitle}
          trigger={<IconButton icon={Pencil} aria-label={t.customers.edit(name)} />}
        >
          {(close) => <EditCustomerForm customer={customer} onDone={close} />}
        </FormDialog>
        {canDelete && (
          <FormDialog
            title={t.customers.removeTitle}
            trigger={<IconButton icon={Trash2} aria-label={t.customers.remove(name)} />}
          >
            {(close) => <DeleteConfirm customer={customer} onDone={close} />}
          </FormDialog>
        )}
      </div>
    </li>
  )
}
