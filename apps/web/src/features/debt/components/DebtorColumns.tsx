'use client'

import {
  type Debtor,
  debtAge,
  type DebtAge,
  debtorView,
  formatMoney,
  formatVnDate,
} from '@kimhuyhoang/shared'
import type { DataColumn } from '../../../components/layout/data-table'
import { Badge } from '../../../components/ui/badge'
import { t } from '../../../i18n/vi'
import { CollectDebtButton } from '../../debt-payments/components/CollectDebtButton'
import { DebtLedgerButton } from './DebtLedgerButton'

const AGE_TONES = {
  UP_TO_30: 'neutral',
  FROM_31_TO_60: 'warning',
  OVER_60: 'danger',
} as const satisfies Record<DebtAge, string>

interface ColumnOptions {
  /** Đang lọc một cửa hàng: số tiền và tuổi nợ tính theo hoá đơn ở đó. */
  storeId: string | undefined
  now: number
  onCollectOpenChange: (open: boolean) => void
}

export function debtorColumns({ storeId, now, onCollectOpenChange }: ColumnOptions): DataColumn<Debtor>[] {
  const amountOf = (debtor: Debtor) => debtorView(debtor, storeId)?.amount ?? 0
  const oldestOf = (debtor: Debtor) => debtorView(debtor, storeId)?.oldestSoldAt ?? null
  const totalColumn: DataColumn<Debtor> = {
    id: 'total',
    header: t.debt.total,
    cell: (debtor) => formatMoney(debtor.debtBalance),
    sortValue: (debtor) => debtor.debtBalance,
    numeric: true,
  }

  return [
    {
      id: 'name',
      header: t.customers.columns.customer,
      cell: (debtor) => (
        <div className="min-w-44">
          <DebtLedgerButton customer={debtor} />
          <p className="text-xs text-muted">{debtor.code}</p>
        </div>
      ),
      sortValue: (debtor) => debtor.name,
      fixed: true,
      priority: true,
    },
    { id: 'phone', header: t.customers.columns.phone, cell: (debtor) => debtor.phone },
    {
      id: 'owing',
      header: storeId ? t.debt.owingAtStore : t.debt.owing,
      cell: (debtor) => formatMoney(amountOf(debtor)),
      sortValue: amountOf,
      numeric: true,
    },
    ...(storeId ? [totalColumn] : []),
    {
      id: 'oldest',
      header: t.debt.oldest,
      cell: (debtor) => {
        const oldest = oldestOf(debtor)
        return oldest === null ? '—' : formatVnDate(oldest)
      },
      // Không có hoá đơn thì xếp như nợ mới nhất.
      sortValue: (debtor) => oldestOf(debtor) ?? now,
    },
    {
      id: 'age',
      header: t.debt.age,
      cell: (debtor) => {
        const oldest = oldestOf(debtor)
        if (oldest === null) return '—'
        const age = debtAge(oldest, now)
        return <Badge tone={AGE_TONES[age]}>{t.debt.ages[age]}</Badge>
      },
    },
    {
      id: 'actions',
      header: t.table.actions,
      cell: (debtor) => (
        <div className="flex justify-end">
          <CollectDebtButton customer={debtor} onOpenChange={onCollectOpenChange} />
        </div>
      ),
      fixed: true,
    },
  ]
}
