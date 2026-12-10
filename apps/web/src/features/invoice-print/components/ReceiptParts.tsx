// Phần chung của hai khổ giấy.
import { formatMoney, formatVnDate, type InvoiceReceipt } from '@kimhuyhoang/shared'
import { cn } from '../../../components/ui/cn'
import { t } from '../../../i18n/vi'

export function StoreHeading({
  store,
}: Readonly<{ store: Pick<InvoiceReceipt['store'], 'name' | 'address' | 'phone'> }>) {
  return (
    <header className="text-center">
      <p className="text-base font-bold uppercase">{store.name}</p>
      {store.address && <p>{store.address}</p>}
      {store.phone && <p>{t.print.phone(store.phone)}</p>}
    </header>
  )
}

export function InvoiceHeading({ receipt }: Readonly<{ receipt: InvoiceReceipt }>) {
  const { invoiceNo, soldAt, sellerName, customer, status } = receipt
  return (
    <div>
      <h1 className="text-center text-base font-bold uppercase">{t.print.title}</h1>
      {/* R5: hoá đơn đã huỷ vẫn in lại được nhưng không được nhầm với hoá đơn còn hiệu lực. */}
      {status === 'CANCELLED' && (
        <p className="my-1 border-2 border-ink py-1 text-center text-base font-bold uppercase">
          {t.print.cancelled}
        </p>
      )}
      <p className="text-center tabular-nums">
        {invoiceNo} · {formatVnDate(soldAt)}
      </p>
      <p className="mt-2">{t.print.seller(sellerName)}</p>
      <p>
        {t.print.customer(customer?.name ?? t.customers.walkIn)}
        {customer?.phone && ` · ${customer.phone}`}
      </p>
    </div>
  )
}

export function Row({
  label,
  amount,
  strong,
}: Readonly<{ label: string; amount: number; strong?: boolean }>) {
  return (
    <div className={cn('flex justify-between gap-4', strong && 'text-sm font-bold')}>
      <dt>{label}</dt>
      <dd className="tabular-nums">{formatMoney(amount)}</dd>
    </div>
  )
}

/** Tổng tiền, đã trả và công nợ. */
export function ReceiptTotals({ receipt }: Readonly<{ receipt: InvoiceReceipt }>) {
  const { subtotal, discount, total, paidCash, paidTransfer, debtAmount, debt } = receipt
  return (
    <dl aria-label={t.print.totals} className="flex flex-col gap-0.5">
      {discount > 0 && (
        <>
          <Row label={t.print.subtotal} amount={subtotal} />
          <Row label={t.print.discount} amount={-discount} />
        </>
      )}
      <Row label={t.print.total} amount={total} strong />
      {/* R9: hai số nguyên VNĐ. */}
      <Row label={t.print.paid} amount={paidCash + paidTransfer} />
      {debtAmount > 0 && <Row label={t.print.owed} amount={debtAmount} />}
      {debt && (
        <div className="mt-1 border-t border-dashed border-ink pt-1">
          <Row label={t.print.debtBefore} amount={debt.before} />
          <Row label={t.print.debtAfter} amount={debt.after} strong />
        </div>
      )}
    </dl>
  )
}

export function ReceiptFooter({ text }: Readonly<{ text: string }>) {
  return text ? <p className="text-center whitespace-pre-line">{text}</p> : null
}
