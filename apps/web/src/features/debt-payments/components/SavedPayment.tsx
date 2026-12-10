import { type DebtPayment, formatMoney } from '@kimhuyhoang/shared'
import { CircleCheck, Printer } from 'lucide-react'
import Link from 'next/link'
import { Button, buttonClass } from '../../../components/ui/button'
import { t } from '../../../i18n/vi'

export function SavedPayment({ payment, onClose }: Readonly<{ payment: DebtPayment; onClose: () => void }>) {
  return (
    <div className="flex flex-col gap-4">
      <p role="status" className="flex items-center gap-2 font-medium text-success">
        <CircleCheck aria-hidden className="size-5 shrink-0" />
        {t.debtPayments.saved(payment.docNo, formatMoney(payment.amount))}
      </p>
      <div className="flex justify-end gap-2">
        <Button variant="outline" onClick={onClose}>
          {t.common.close}
        </Button>
        <Link href={`/print/debt-payment/?id=${payment.id}`} target="_blank" className={buttonClass()}>
          <Printer aria-hidden className="size-4" />
          {t.debtPayments.print}
        </Link>
      </div>
    </div>
  )
}
