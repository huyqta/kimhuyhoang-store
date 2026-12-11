import {
  type ExcelColumn,
  excelSheet,
  type SalesFigures,
  type SalesReport,
  type SalesReportGroup,
  TOP_PRODUCTS_LIMIT,
  type TopProducts,
  vnDayRange,
} from '@kimhuyhoang/shared'
import { t } from '../../i18n/vi'
import { productExcelColumns } from '../../lib/excel-columns'

type TopProduct = TopProducts['items'][number]
/** `key: null` là dòng tổng cộng. */
type Row = SalesFigures & { key: string | null; storeName: string | null }

const text = t.salesReport

function groupColumn(groupBy: SalesReportGroup): ExcelColumn<Row> {
  const header = text.groups[groupBy]
  if (groupBy === 'store') return { header, value: (row) => row.storeName ?? t.print.total }
  // Khoá là `YYYY-MM-DD` hoặc `YYYY-MM`; ghi thành ngày thật để Excel sắp và lọc được.
  return {
    header,
    format: groupBy === 'day' ? 'date' : 'month',
    value: ({ key }) => {
      if (key === null) return t.print.total
      return vnDayRange(groupBy === 'day' ? key : `${key}-01`).start
    },
  }
}

export function salesSheet({ items, totals }: SalesReport, groupBy: SalesReportGroup) {
  return excelSheet<Row>(
    text.tab,
    [
      groupColumn(groupBy),
      { header: text.columns.invoiceCount, format: 'count', value: (row) => row.invoiceCount },
      { header: text.columns.salesTotal, format: 'money', value: (row) => row.salesTotal },
      { header: text.columns.returnTotal, format: 'money', value: (row) => row.returnTotal },
      { header: text.revenue, format: 'money', value: (row) => row.revenue },
      { header: text.cost, format: 'money', value: (row) => row.cost },
      { header: text.grossProfit, format: 'money', value: (row) => row.grossProfit },
    ],
    [...items, { ...totals, key: null, storeName: null }],
  )
}

export function topProductsSheet({ items }: TopProducts) {
  return excelSheet<TopProduct>(
    text.topTitle(TOP_PRODUCTS_LIMIT),
    [
      ...productExcelColumns<TopProduct>(),
      { header: text.columns.quantity, format: 'quantity', value: (row) => row.quantity },
      { header: text.columns.amount, format: 'money', value: (row) => row.amount },
    ],
    items,
  )
}
