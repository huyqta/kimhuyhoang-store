'use client'

import {
  formatMoney,
  formatVnDateTime,
  type InvoiceList,
  type InvoiceSort,
  InvoiceStatus,
} from '@kimhuyhoang/shared'
import Link from 'next/link'
import { Suspense } from 'react'
import type { DataColumn } from '../../../components/layout/data-table'
import { PageHeader } from '../../../components/layout/page-header'
import { Loading } from '../../../components/ui/loading'
import { SelectField } from '../../../components/ui/select-field'
import { t } from '../../../i18n/vi'
import { useCurrentUser } from '../../auth/queries'
import { DocTable } from '../../inventory-docs/components/DocTable'
import { useServerList } from '../../inventory-docs/use-doc-list'
import { useInvoices } from '../queries'
import { InvoiceStatusBadge } from './InvoiceStatusBadge'
import { CustomerFilter, SellerFilter } from './SalesFilters'

type Row = InvoiceList['items'][number]

const STATUSES = InvoiceStatus.options
const SORTS = ['soldAt'] as const satisfies readonly InvoiceSort[]

const COLUMNS: DataColumn<Row>[] = [
  {
    id: 'invoiceNo',
    header: t.salesHistory.invoiceNo,
    cell: (invoice) => (
      <Link
        href={`/sales/detail/?id=${invoice.id}`}
        aria-label={t.salesHistory.open(invoice.invoiceNo)}
        className="font-medium text-brand underline-offset-2 after:absolute after:inset-0 after:rounded-md hover:underline focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-brand"
      >
        {invoice.invoiceNo}
      </Link>
    ),
    fixed: true,
    priority: true,
  },
  {
    id: 'soldAt',
    header: t.salesHistory.soldAt,
    cell: (invoice) => formatVnDateTime(invoice.soldAt),
    className: 'whitespace-nowrap',
  },
  {
    id: 'customer',
    header: t.salesHistory.customer,
    cell: (invoice) => invoice.customerName ?? t.customers.walkIn,
  },
  { id: 'seller', header: t.salesHistory.seller, cell: (invoice) => invoice.sellerName },
  {
    id: 'total',
    header: t.salesHistory.total,
    cell: (invoice) => formatMoney(invoice.total),
    numeric: true,
  },
  {
    id: 'debt',
    header: t.salesHistory.debt,
    cell: (invoice) => (invoice.debtAmount > 0 ? formatMoney(invoice.debtAmount) : null),
    numeric: true,
  },
  {
    id: 'status',
    header: t.salesHistory.status,
    cell: (invoice) => <InvoiceStatusBadge status={invoice.status} />,
  },
]

function Results() {
  const list = useServerList('invoices', SORTS)
  const isAdmin = useCurrentUser().data?.role === 'ADMIN'
  const status = STATUSES.find((value) => value === list.filter('status'))
  // R12: User chỉ thấy hoá đơn của mình nên không lọc theo nhân viên.
  const createdBy = isAdmin ? list.filter('createdBy') : undefined
  const customerId = list.filter('customerId')
  const query = useInvoices({
    ...list.params,
    ...(status && { status }),
    ...(createdBy && { createdBy }),
    ...(customerId && { customerId }),
  })

  return (
    <DocTable
      list={list}
      query={query}
      label={t.nav.sales}
      columns={COLUMNS}
      emptyText={t.salesHistory.empty}
      emptyFilteredText={t.salesHistory.emptyFiltered}
      filtered={Boolean(status ?? createdBy ?? customerId)}
      toolbar={
        <>
          {isAdmin && (
            <SellerFilter
              value={createdBy}
              onChange={(value) => {
                list.setFilter({ createdBy: value })
              }}
            />
          )}
          <SelectField
            label={t.salesHistory.status}
            value={status ?? ''}
            onChange={(event) => {
              list.setFilter({ status: event.target.value || undefined })
            }}
          >
            <option value="">{t.salesHistory.allStatuses}</option>
            {STATUSES.map((value) => (
              <option key={value} value={value}>
                {t.salesHistory.statuses[value]}
              </option>
            ))}
          </SelectField>
          <CustomerFilter
            value={customerId}
            onChange={(value) => {
              list.setFilter({ customerId: value })
            }}
          />
        </>
      }
    />
  )
}

/** F6: lịch sử bán hàng của cửa hàng đang làm việc; User chỉ thấy hoá đơn của mình. */
export function SalesHistory() {
  return (
    <>
      <PageHeader title={t.nav.sales} />
      {/* Static export: component đọc query string phải nằm trong Suspense. */}
      <Suspense fallback={<Loading />}>
        <Results />
      </Suspense>
    </>
  )
}
