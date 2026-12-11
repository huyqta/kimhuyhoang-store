import {
  DEBT_AGES,
  type DebtMovementFigures,
  type DebtMovementReport,
  type DebtReport,
  excelSheet,
} from '@kimhuyhoang/shared'
import { t } from '../../i18n/vi'

type StoreDebt = DebtReport['stores'][number]
type Movement = DebtMovementFigures & { storeName: string }

const text = t.debtReport

/** Trang tổng hợp (như các thẻ trên màn hình) và trang theo cửa hàng. */
export function outstandingSheets(report: DebtReport, oneStore: boolean) {
  const summary = [
    { label: text.total, amount: report.total },
    ...DEBT_AGES.map((age) => ({ label: text.aged(t.debt.ages[age]), amount: report.byAge[age] })),
    // Nợ điều chỉnh không thuộc cửa hàng nào.
    ...(oneStore ? [] : [{ label: text.uninvoiced, amount: report.uninvoiced }]),
  ]
  return [
    excelSheet<(typeof summary)[number]>(
      t.excel.summarySheet,
      [
        { header: t.excel.item, value: (row) => row.label },
        { header: t.excel.amount, format: 'money', value: (row) => row.amount },
      ],
      summary,
    ),
    excelSheet<StoreDebt>(
      text.byStore,
      [
        { header: t.stockReport.store, value: (row) => row.storeName },
        ...DEBT_AGES.map((age) => ({
          header: t.debt.ages[age],
          format: 'money' as const,
          value: (row: StoreDebt) => row.byAge[age],
        })),
        { header: text.owing, format: 'money', value: (row) => row.total },
      ],
      report.stores,
    ),
  ]
}

export function debtMovementSheet({ items, totals }: DebtMovementReport) {
  return excelSheet<Movement>(
    text.movements,
    [
      { header: t.stockReport.store, value: (row) => row.storeName },
      { header: text.newDebt, format: 'money', value: (row) => row.newDebt },
      { header: text.collected, format: 'money', value: (row) => row.collected },
      { header: text.returned, format: 'money', value: (row) => row.returned },
      { header: text.adjusted, format: 'money', value: (row) => row.adjusted },
      { header: text.netChange, format: 'money', value: (row) => row.netChange },
    ],
    [...items, { ...totals, storeName: t.print.total }],
  )
}
