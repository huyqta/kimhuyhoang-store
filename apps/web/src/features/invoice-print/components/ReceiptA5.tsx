import { formatMoney, formatQuantity, type InvoiceReceipt } from '@kimhuyhoang/shared'
import { cn } from '../../../components/ui/cn'
import { t } from '../../../i18n/vi'
import { InvoiceHeading, ReceiptFooter, ReceiptTotals, StoreHeading } from './ReceiptParts'

const CELL = 'border border-ink px-1.5 py-1 align-top'
const NUMBER = cn(CELL, 'text-right tabular-nums whitespace-nowrap')

/** Giấy A5 dọc (148mm, lề 8mm). */
export function ReceiptA5({ receipt }: Readonly<{ receipt: InvoiceReceipt }>) {
  return (
    <article
      aria-label={t.print.papers.a5}
      className="flex w-[148mm] max-w-full flex-col gap-3 bg-surface p-[8mm] text-xs shadow-sm print:w-full print:p-0 print:shadow-none"
    >
      <StoreHeading store={receipt.store} />
      <InvoiceHeading receipt={receipt} />
      <div className="overflow-x-auto print:overflow-visible">
        <table aria-label={t.print.items} className="w-full border-collapse">
          <thead>
            <tr>
              <th className={CELL}>{t.print.columns.index}</th>
              <th className={cn(CELL, 'text-left')}>{t.print.columns.product}</th>
              <th className={CELL}>{t.print.columns.unit}</th>
              <th className={CELL}>{t.print.columns.quantity}</th>
              <th className={CELL}>{t.print.columns.unitPrice}</th>
              <th className={CELL}>{t.print.columns.amount}</th>
            </tr>
          </thead>
          <tbody>
            {receipt.items.map((item, index) => (
              <tr key={item.productId} className="break-inside-avoid">
                <td className={cn(CELL, 'text-center')}>{index + 1}</td>
                <td className={CELL}>
                  {item.productName}
                  {item.discount > 0 && <p>{t.print.lineDiscount(formatMoney(item.discount))}</p>}
                </td>
                <td className={cn(CELL, 'text-center')}>{item.unit}</td>
                <td className={NUMBER}>{formatQuantity(item.quantity)}</td>
                <td className={NUMBER}>{formatMoney(item.unitPrice)}</td>
                <td className={NUMBER}>{formatMoney(item.lineTotal)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="w-3/5 break-inside-avoid self-end">
        <ReceiptTotals receipt={receipt} />
      </div>
      <ReceiptFooter text={receipt.store.receiptFooter} />
    </article>
  )
}
