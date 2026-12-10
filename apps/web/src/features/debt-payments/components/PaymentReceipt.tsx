import { type DebtPaymentReceipt, formatVnDateTime } from '@kimhuyhoang/shared'
import { t } from '../../../i18n/vi'
import { Row, StoreHeading } from '../../invoice-print/components/ReceiptParts'

function Content({ receipt }: Readonly<{ receipt: DebtPaymentReceipt }>) {
  const { docNo, status, createdAt, collectorName, customer, method, note, allocations, debt } = receipt
  return (
    <>
      <StoreHeading store={receipt.store} />
      <div>
        <h1 className="text-center text-base font-bold uppercase">{t.debtPayments.receiptTitle}</h1>
        {status === 'CANCELLED' && (
          <p className="my-1 border-2 border-ink py-1 text-center text-base font-bold uppercase">
            {t.debtPayments.cancelled}
          </p>
        )}
        <p className="text-center tabular-nums">
          {docNo} · {formatVnDateTime(createdAt)}
        </p>
        <p className="mt-2">{t.debtPayments.collector(collectorName)}</p>
        <p>
          {t.print.customer(customer.name)}
          {` · ${customer.phone ?? customer.code}`}
        </p>
        <p>{t.debtPayments.methodOf(t.debtPayments.methods[method])}</p>
        {note && <p>{t.debtPayments.noteOf(note)}</p>}
      </div>
      <dl
        aria-label={t.print.totals}
        className="flex flex-col gap-0.5 border-y border-dashed border-ink py-1"
      >
        <Row label={t.print.debtBefore} amount={debt.before} />
        <Row label={t.debtPayments.received} amount={receipt.amount} strong />
        <Row label={t.print.debtAfter} amount={debt.after} strong />
      </dl>
      {allocations.length > 0 && (
        <div>
          <p className="font-medium">{t.debtPayments.appliedTo}</p>
          <dl aria-label={t.debtPayments.appliedTo}>
            {allocations.map((row) => (
              <Row key={row.invoiceId} label={row.invoiceNo} amount={row.amount} />
            ))}
          </dl>
        </div>
      )}
      <div className="flex break-inside-avoid justify-around pb-12 font-medium">
        <p>{t.debtPayments.payer}</p>
        <p>{t.debtPayments.receiver}</p>
      </div>
    </>
  )
}

/** Giấy in nhiệt 80mm, vùng in được 72mm. */
export function PaymentReceiptK80({ receipt }: Readonly<{ receipt: DebtPaymentReceipt }>) {
  return (
    <article
      aria-label={t.print.papers.k80}
      className="flex w-[72mm] max-w-full flex-col gap-2 bg-surface px-2 py-3 text-xs shadow-sm print:mx-auto print:px-0 print:shadow-none"
    >
      <Content receipt={receipt} />
    </article>
  )
}

/** Giấy A5 dọc (148mm, lề 8mm). */
export function PaymentReceiptA5({ receipt }: Readonly<{ receipt: DebtPaymentReceipt }>) {
  return (
    <article
      aria-label={t.print.papers.a5}
      className="flex w-[148mm] max-w-full flex-col gap-3 bg-surface p-[8mm] text-xs shadow-sm print:w-full print:p-0 print:shadow-none"
    >
      <Content receipt={receipt} />
    </article>
  )
}
