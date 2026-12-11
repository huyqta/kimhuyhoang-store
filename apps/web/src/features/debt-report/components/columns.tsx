import { DEBT_AGES, type DebtMovementReport, type DebtReport } from '@kimhuyhoang/shared'
import type { DataColumn } from '../../../components/layout/data-table'
import { numberColumn } from '../../../components/layout/number-column'
import { t } from '../../../i18n/vi'

type StoreDebt = DebtReport['stores'][number]
type StoreMovement = DebtMovementReport['items'][number]

const text = t.debtReport

function storeColumn<Row extends { storeName: string }>(): DataColumn<Row> {
  return {
    id: 'store',
    header: t.stockReport.store,
    cell: (row) => <span className="font-medium">{row.storeName}</span>,
    sortValue: (row) => row.storeName,
    fixed: true,
    priority: true,
  }
}

export const outstandingColumns: DataColumn<StoreDebt>[] = [
  storeColumn<StoreDebt>(),
  ...DEBT_AGES.map((age) => numberColumn<StoreDebt>(age, t.debt.ages[age], (row) => row.byAge[age])),
  numberColumn<StoreDebt>('total', text.owing, (row) => row.total),
]

export const movementColumns: DataColumn<StoreMovement>[] = [
  storeColumn<StoreMovement>(),
  numberColumn<StoreMovement>('newDebt', text.newDebt, (row) => row.newDebt),
  numberColumn<StoreMovement>('collected', text.collected, (row) => row.collected),
  numberColumn<StoreMovement>('returned', text.returned, (row) => row.returned),
  numberColumn<StoreMovement>('adjusted', text.adjusted, (row) => row.adjusted),
  numberColumn<StoreMovement>('netChange', text.netChange, (row) => row.netChange),
]
