'use client'

import type { Customer } from '@kimhuyhoang/shared'
import { Scale } from 'lucide-react'
import { FormDialog } from '../../../components/ui/form-dialog'
import { IconButton } from '../../../components/ui/icon-button'
import { lazyForm } from '../../../components/ui/lazy-form'
import { t } from '../../../i18n/vi'

const DebtAdjustmentForm = lazyForm(async () => (await import('./DebtAdjustmentForm')).DebtAdjustmentForm)

/** Nút điều chỉnh nợ trên một dòng khách; nơi gọi chỉ hiện cho Admin. */
export function AdjustDebtButton({
  customer,
  onOpenChange,
}: Readonly<{ customer: Customer; onOpenChange?: (open: boolean) => void }>) {
  return (
    <FormDialog
      title={t.debtAdjustments.title}
      onOpenChange={onOpenChange}
      trigger={<IconButton icon={Scale} aria-label={t.debtAdjustments.adjust(customer.name)} />}
    >
      {(close, hold) => <DebtAdjustmentForm customer={customer} onDone={close} hold={hold} />}
    </FormDialog>
  )
}
