import { formatMoney, formatVnDate, type InvoiceList } from '@kimhuyhoang/shared'
import type { DataColumn } from '../../../components/layout/data-table'
import { Badge } from '../../../components/ui/badge'
import { StatusBadge } from '../../../components/ui/status-badge'
import { t } from '../../../i18n/vi'
import { InvoiceDetailButton } from './InvoiceDetail'

export type InvoiceRow = InvoiceList['items'][number]

/** Cột người bán chỉ có ích với Admin: nhân viên chỉ thấy hoá đơn của mình. */
export function invoiceColumns(showSeller: boolean): DataColumn<InvoiceRow>[] {
  const seller: DataColumn<InvoiceRow> = {
    id: 'seller',
    header: t.salesHistory.seller,
    cell: (invoice) => invoice.sellerName,
  }
  return [
    {
      id: 'invoiceNo',
      header: t.salesHistory.invoiceNo,
      cell: (invoice) => <InvoiceDetailButton id={invoice.id} invoiceNo={invoice.invoiceNo} />,
      fixed: true,
      priority: true,
    },
    {
      id: 'status',
      header: t.table.status,
      cell: (invoice) => (
        <span className="inline-flex flex-wrap gap-1">
          <StatusBadge status={invoice.status} />
          {invoice.returnStatus !== 'NONE' && (
            <Badge tone="warning">{t.salesHistory.returnStatuses[invoice.returnStatus]}</Badge>
          )}
        </span>
      ),
    },
    {
      id: 'soldAt',
      header: t.salesHistory.soldAt,
      cell: (invoice) => formatVnDate(invoice.soldAt),
      className: 'whitespace-nowrap text-muted',
    },
    {
      id: 'customer',
      header: t.salesHistory.customer,
      cell: (invoice) => invoice.customerName ?? t.customers.walkIn,
    },
    ...(showSeller ? [seller] : []),
    {
      id: 'total',
      header: t.salesHistory.total,
      cell: (invoice) => formatMoney(invoice.total),
      numeric: true,
    },
    {
      id: 'returnedTotal',
      header: t.salesHistory.returnedTotal,
      cell: (invoice) => formatMoney(invoice.returnedTotal),
      numeric: true,
    },
    {
      id: 'debt',
      header: t.salesHistory.debt,
      cell: (invoice) => formatMoney(invoice.debtAmount),
      numeric: true,
    },
  ]
}
