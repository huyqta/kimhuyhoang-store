'use client'

import type { Customer } from '@kimhuyhoang/shared'
import { Scale } from 'lucide-react'
import { FormDialog } from '../../../components/ui/form-dialog'
import { IconButton } from '../../../components/ui/icon-button'
import { t } from '../../../i18n/vi'
import { DebtAdjustmentForm } from './DebtAdjustmentForm'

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
