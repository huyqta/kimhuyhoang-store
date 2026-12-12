import { type ExcelColumn, excelSheet, type InvoiceList } from '@kimhuyhoang/shared'
import { t } from '../../i18n/vi'

type InvoiceRow = InvoiceList['items'][number]

const text = t.salesHistory

/** Cùng các cột với bảng trên màn hình; cột người bán chỉ có với Admin. */
export function invoiceSheet(invoices: InvoiceRow[], showSeller: boolean) {
  const seller: ExcelColumn<InvoiceRow> = { header: text.seller, value: (row) => row.sellerName }
  return excelSheet<InvoiceRow>(
    t.nav.sales,
    [
      { header: text.invoiceNo, value: (row) => row.invoiceNo },
      { header: t.table.status, value: (row) => text.statuses[row.status] },
      {
        header: text.returnState,
        value: (row) => (row.returnStatus === 'NONE' ? '' : text.returnStatuses[row.returnStatus]),
      },
      { header: text.soldAt, format: 'date', value: (row) => row.soldAt },
      { header: text.customer, value: (row) => row.customerName ?? t.customers.walkIn },
      ...(showSeller ? [seller] : []),
      { header: text.total, format: 'money', value: (row) => row.total },
      { header: text.returnedTotal, format: 'money', value: (row) => row.returnedTotal },
      { header: text.debt, format: 'money', value: (row) => row.debtAmount },
    ],
    invoices,
  )
}
