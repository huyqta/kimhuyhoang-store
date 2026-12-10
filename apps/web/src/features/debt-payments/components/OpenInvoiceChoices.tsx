'use client'

import { type CreateDebtPaymentInput, formatMoney, formatVnDate } from '@kimhuyhoang/shared'
import { useController } from 'react-hook-form'
import { Button } from '../../../components/ui/button'
import { t } from '../../../i18n/vi'
import { useOpenDebt } from '../queries'

/** Chọn hoá đơn cụ thể để trừ nợ; không chọn gì thì máy chủ trừ hoá đơn cũ nhất trước. */
export function OpenInvoiceChoices({ customerId }: Readonly<{ customerId: string }>) {
  const { data } = useOpenDebt(customerId)
  const invoices = data?.invoices ?? []
  const { field } = useController<CreateDebtPaymentInput, 'invoiceIds'>({ name: 'invoiceIds' })
  const chosen = field.value ?? []
  const listed = new Set(invoices.map((invoice) => invoice.id))
  // Hoá đơn đã chọn có thể vừa được thu hết hoặc bị huỷ ở máy khác, không còn ô để bỏ chọn.
  const gone = data ? chosen.filter((id) => !listed.has(id)) : []
  // Danh sách rỗng không hợp lệ: bỏ hết thì quay về tự phân bổ.
  const choose = (next: string[]) => {
    field.onChange(next.length > 0 ? next : undefined)
  }
  if (invoices.length === 0 && gone.length === 0) return null

  return (
    <fieldset className="flex flex-col gap-1">
      <legend className="text-sm font-medium">{t.debtPayments.invoices}</legend>
      <p className="text-xs text-muted">{t.debtPayments.invoicesHint}</p>
      {gone.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <p role="status" className="text-sm font-medium text-warning">
            {t.debtPayments.invoicesGone}
          </p>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              choose(chosen.filter((id) => listed.has(id)))
            }}
          >
            {t.debtPayments.dropGone}
          </Button>
        </div>
      )}
      <div className="max-h-48 overflow-y-auto">
        {invoices.map((invoice) => (
          <label key={invoice.id} className="flex min-h-9 items-center gap-2 text-sm touch:min-h-11">
            <input
              type="checkbox"
              className="size-4 shrink-0 accent-brand"
              checked={chosen.includes(invoice.id)}
              onChange={(event) => {
                choose(
                  event.target.checked ? [...chosen, invoice.id] : chosen.filter((id) => id !== invoice.id),
                )
              }}
            />
            {t.debtPayments.invoiceOwing(
              invoice.invoiceNo,
              formatVnDate(invoice.soldAt),
              invoice.storeName,
              formatMoney(invoice.remaining),
            )}
          </label>
        ))}
      </div>
    </fieldset>
  )
}
