'use client'

import { formatCount, formatMoney, type StoreComparison } from '@kimhuyhoang/shared'
import { useMemo } from 'react'
import { type DataColumn, DataTable } from '../../../components/layout/data-table'
import { t } from '../../../i18n/vi'
import { useStoreComparison } from '../queries'
import { revenueOf } from '../revenue'

type StoreRow = StoreComparison['items'][number]

const text = t.dashboard

function columnsFor(deductReturns: boolean): DataColumn<StoreRow>[] {
  const numberColumn = (
    id: string,
    header: string,
    valueOf: (row: StoreRow) => number,
    format: (value: number) => string,
  ): DataColumn<StoreRow> => ({
    id,
    header,
    cell: (row) => format(valueOf(row)),
    sortValue: valueOf,
    numeric: true,
  })
  return [
    {
      id: 'store',
      header: text.columns.store,
      cell: (row) => <span className="font-medium">{row.storeName}</span>,
      sortValue: (row) => row.storeName,
      fixed: true,
      priority: true,
    },
    numberColumn('revenue', text.columns.revenue, (row) => revenueOf(row, deductReturns), formatMoney),
    numberColumn('returnTotal', text.columns.returnTotal, (row) => row.returnTotal, formatMoney),
    numberColumn('invoiceCount', text.columns.invoiceCount, (row) => row.invoiceCount, formatCount),
  ]
}

/** Chỉ Admin: số hôm nay của từng cửa hàng. */
export function StoreComparisonTable({ deductReturns }: Readonly<{ deductReturns: boolean }>) {
  const { data, error, refetch } = useStoreComparison()
  const columns = useMemo(() => columnsFor(deductReturns), [deductReturns])
  return (
    <DataTable
      storageKey="store-comparison"
      title={text.comparison}
      label={text.comparison}
      columns={columns}
      rows={data?.items}
      getRowId={(row) => row.storeId}
      error={error}
      onRetry={() => void refetch()}
      emptyText={text.comparisonEmpty}
      complete
    />
  )
}
