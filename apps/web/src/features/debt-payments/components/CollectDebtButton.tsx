'use client'

import type { Customer } from '@kimhuyhoang/shared'
import { HandCoins } from 'lucide-react'
import { FormDialog } from '../../../components/ui/form-dialog'
import { IconButton } from '../../../components/ui/icon-button'
import { lazyForm } from '../../../components/ui/lazy-form'
import { t } from '../../../i18n/vi'
import { useUnsentKey } from '../queries'
import { unsentPayment } from '../unsent-payment'

const DebtPaymentForm = lazyForm(async () => (await import('./DebtPaymentForm')).DebtPaymentForm)

/**
 * Nút thu nợ trên một dòng khách. Hết nợ thì mờ đi chứ không gỡ, để hộp thoại vừa lưu không mất;
 * còn phiếu gửi dở thì vẫn bấm được, vì có thể chính phiếu đó đã thu hết nợ (R13).
 */
export function CollectDebtButton({
  customer,
  onOpenChange,
}: Readonly<{ customer: Customer; onOpenChange?: (open: boolean) => void }>) {
  const key = useUnsentKey(customer.id)
  return (
    <FormDialog
      title={t.debtPayments.title}
      onOpenChange={onOpenChange}
      trigger={
        <IconButton
          icon={HandCoins}
          aria-label={t.debtPayments.collect(customer.name)}
          disabled={customer.debtBalance <= 0 && !unsentPayment(key)}
        />
      }
    >
      {(close, hold) => <DebtPaymentForm customer={customer} onClose={close} hold={hold} />}
    </FormDialog>
  )
}
