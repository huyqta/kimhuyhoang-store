import {
  formatCount,
  formatMoney,
  formatQuantity,
  formatVnDate,
  type SalesReport,
  type SalesReportGroup,
  type TopProducts,
  vnDayRange,
} from '@kimhuyhoang/shared'
import type { DataColumn } from '../../../components/layout/data-table'
import { Badge } from '../../../components/ui/badge'
import { t } from '../../../i18n/vi'

export type SalesRow = SalesReport['items'][number]
type TopProduct = TopProducts['items'][number]

const text = t.salesReport

/** `2026-03-05` → `05/03/2026`; `2026-03` → `03/2026`; cửa hàng thì hiện tên. */
function labelOf(row: SalesRow, groupBy: SalesReportGroup): string {
  if (groupBy === 'store') return row.storeName ?? ''
  if (groupBy === 'month') return `${row.key.slice(5)}/${row.key.slice(0, 4)}`
  return formatVnDate(vnDayRange(row.key).start)
}

function numberColumn<Row>(
  id: string,
  header: string,
  valueOf: (row: Row) => number,
  format: (value: number) => string = formatMoney,
): DataColumn<Row> {
  return { id, header, cell: (row) => format(valueOf(row)), sortValue: valueOf, numeric: true }
}

export function salesColumns(groupBy: SalesReportGroup): DataColumn<SalesRow>[] {
  return [
    {
      id: 'group',
      header: text.groups[groupBy],
      cell: (row) => <span className="font-medium">{labelOf(row, groupBy)}</span>,
      // Ngày, tháng sắp theo khoá `YYYY-MM-DD` chứ không theo chữ hiển thị.
      sortValue: (row) => row.storeName ?? row.key,
      fixed: true,
      priority: true,
    },
    numberColumn<SalesRow>('invoiceCount', text.columns.invoiceCount, (row) => row.invoiceCount, formatCount),
    numberColumn<SalesRow>('salesTotal', text.columns.salesTotal, (row) => row.salesTotal),
    numberColumn<SalesRow>('returnTotal', text.columns.returnTotal, (row) => row.returnTotal),
    numberColumn<SalesRow>('revenue', text.revenue, (row) => row.revenue),
    numberColumn<SalesRow>('cost', text.cost, (row) => row.cost),
    numberColumn<SalesRow>('grossProfit', text.grossProfit, (row) => row.grossProfit),
  ]
}

export const topProductColumns: DataColumn<TopProduct>[] = [
  {
    id: 'name',
    header: text.columns.product,
    cell: (row) => (
      <div className="min-w-44">
        <p className="font-medium break-words">
          {row.name}
          {!row.isActive && <Badge className="ml-2">{t.products.inactive}</Badge>}
        </p>
        <p className="text-xs text-muted">{row.code}</p>
      </div>
    ),
    sortValue: (row) => row.name,
    fixed: true,
    priority: true,
  },
  {
    id: 'quantity',
    header: text.columns.quantity,
    cell: (row) => `${formatQuantity(row.quantity)} ${row.unit}`,
    sortValue: (row) => row.quantity,
    numeric: true,
  },
  numberColumn<TopProduct>('amount', text.columns.amount, (row) => row.amount),
]
