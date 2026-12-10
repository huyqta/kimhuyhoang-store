'use client'

import { formatMoney, formatQuantity, formatVnDateTime, type InvoiceReceipt } from '@kimhuyhoang/shared'
import { Printer } from 'lucide-react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { Suspense } from 'react'
import { type DataColumn, DataTable } from '../../../components/layout/data-table'
import { PageHeader } from '../../../components/layout/page-header'
import { buttonClass } from '../../../components/ui/button'
import { Card } from '../../../components/ui/card'
import { LoadError } from '../../../components/ui/load-error'
import { Loading } from '../../../components/ui/loading'
import { t } from '../../../i18n/vi'
import { ReceiptTotals } from '../../invoice-print/components/ReceiptParts'
import { useInvoiceReceipt } from '../../invoice-print/queries'
import { InvoiceStatusBadge } from './InvoiceStatusBadge'

const PARENT = { href: '/sales/', label: t.salesHistory.backToList }

type Line = InvoiceReceipt['items'][number]

const LINE_COLUMNS: DataColumn<Line>[] = [
  {
    id: 'product',
    header: t.salesHistory.product,
    cell: (line) => line.productName,
    fixed: true,
    priority: true,
  },
  {
    id: 'quantity',
    header: t.salesHistory.quantity,
    cell: (line) => `${formatQuantity(line.quantity)} ${line.unit}`,
    numeric: true,
  },
  {
    id: 'unitPrice',
    header: t.salesHistory.unitPrice,
    cell: (line) => formatMoney(line.unitPrice),
    numeric: true,
  },
  {
    id: 'discount',
    header: t.salesHistory.lineDiscount,
    cell: (line) => (line.discount > 0 ? formatMoney(line.discount) : null),
    numeric: true,
  },
  {
    id: 'lineTotal',
    header: t.salesHistory.lineTotal,
    cell: (line) => formatMoney(line.lineTotal),
    numeric: true,
  },
]

function Info({ invoice }: Readonly<{ invoice: InvoiceReceipt }>) {
  const { status, soldAt, createdAt, sellerName, customer, store, paidCash, paidTransfer } = invoice
  const facts = [
    [t.salesHistory.status, <InvoiceStatusBadge key="status" status={status} />],
    [t.salesHistory.soldAt, formatVnDateTime(soldAt)],
    [t.salesHistory.enteredAt, formatVnDateTime(createdAt)],
    [t.salesHistory.store, store.name],
    [t.salesHistory.seller, sellerName],
    [
      t.salesHistory.customer,
      [customer?.name ?? t.customers.walkIn, customer?.phone].filter(Boolean).join(' · '),
    ],
    [t.salesHistory.paidCash, formatMoney(paidCash)],
    [t.salesHistory.paidTransfer, formatMoney(paidTransfer)],
  ] as const
  return (
    <Card title={t.salesHistory.info}>
      <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2 lg:grid-cols-4">
        {facts.map(([label, value]) => (
          <div key={label}>
            <dt className="text-xs text-muted">{label}</dt>
            <dd className="font-medium break-words">{value}</dd>
          </div>
        ))}
      </dl>
    </Card>
  )
}

function Detail({ id }: Readonly<{ id: string }>) {
  const { data, error, refetch } = useInvoiceReceipt(id)

  if (!data) {
    return (
      <>
        <PageHeader title={t.nav.sales} parent={PARENT} />
        {error ? <LoadError error={error} onRetry={() => void refetch()} /> : <Loading />}
      </>
    )
  }
  return (
    <>
      <PageHeader
        title={t.salesHistory.detailTitle(data.invoiceNo)}
        parent={PARENT}
        actions={
          <Link href={`/print/invoice/?id=${data.id}`} target="_blank" className={buttonClass()}>
            <Printer aria-hidden className="size-4" />
            {t.salesHistory.reprint}
          </Link>
        }
      />
      <Info invoice={data} />
      <DataTable
        storageKey="invoice-lines"
        label={t.salesHistory.lines}
        columns={LINE_COLUMNS}
        rows={data.items}
        getRowId={(line) => line.productId}
        emptyText={t.salesHistory.empty}
      />
      <Card className="w-full sm:max-w-sm sm:self-end">
        <ReceiptTotals receipt={data} />
      </Card>
    </>
  )
}

function FromUrl() {
  const id = useSearchParams().get('id')
  return id ? <Detail id={id} /> : <p role="alert">{t.salesHistory.noInvoice}</p>
}

/** F6: trang `/sales/detail/?id=…` – xem một hoá đơn và in lại. */
export function InvoiceDetail() {
  return (
    <Suspense fallback={<Loading />}>
      <FromUrl />
    </Suspense>
  )
}
