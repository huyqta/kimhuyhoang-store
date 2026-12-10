import { formatMoney, formatQuantity, type InvoiceReceipt } from '@kimhuyhoang/shared'
import { t } from '../../../i18n/vi'
import { InvoiceHeading, ReceiptFooter, ReceiptTotals, StoreHeading } from './ReceiptParts'

/** Giấy in nhiệt 80mm, vùng in được 72mm: mỗi hàng hai dòng thay vì bảng nhiều cột. */
export function ReceiptK80({ receipt }: Readonly<{ receipt: InvoiceReceipt }>) {
  return (
    <article
      aria-label={t.print.papers.k80}
      className="flex w-[72mm] max-w-full flex-col gap-2 bg-surface px-2 py-3 text-xs shadow-sm print:mx-auto print:px-0 print:shadow-none"
    >
      <StoreHeading store={receipt.store} />
      <InvoiceHeading receipt={receipt} />
      <ul aria-label={t.print.items} className="border-y border-dashed border-ink py-1">
        {receipt.items.map((item) => (
          <li key={item.productId} className="break-inside-avoid py-0.5">
            <p className="font-medium">{item.productName}</p>
            <p className="flex justify-between gap-2 tabular-nums">
              <span>
                {formatQuantity(item.quantity)} {item.unit} × {formatMoney(item.unitPrice)}
              </span>
              <span>{formatMoney(item.lineTotal)}</span>
            </p>
            {item.discount > 0 && <p>{t.print.lineDiscount(formatMoney(item.discount))}</p>}
          </li>
        ))}
      </ul>
      <ReceiptTotals receipt={receipt} />
      <ReceiptFooter text={receipt.store.receiptFooter} />
    </article>
  )
}
