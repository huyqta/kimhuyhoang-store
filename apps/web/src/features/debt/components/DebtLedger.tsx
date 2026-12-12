'use client'

import { type DebtLedgerEntry, formatMoney, formatVnDateTime } from '@kimhuyhoang/shared'
import { useState } from 'react'
import { DataTable, type DataColumn } from '../../../components/layout/data-table'
import { useTablePrefs } from '../../../components/layout/data-table-prefs'
import { t } from '../../../i18n/vi'
import { useDebtLedger } from '../queries'

const STORAGE_KEY = 'debt-ledger'

const columns: DataColumn<DebtLedgerEntry>[] = [
  {
    id: 'entry',
    header: t.debt.entry,
    cell: (entry) => (
      <div>
        <p className="font-medium">{t.debt.kinds[entry.kind]}</p>
        {entry.docNo && <p className="text-xs text-muted tabular-nums">{entry.docNo}</p>}
        {entry.reason && <p className="text-xs break-words text-muted">{entry.reason}</p>}
        {entry.apiToken && (
          <p className="text-xs break-words text-muted">
            {t.apiTokens.documentCreatedBy(entry.apiToken.name, formatVnDateTime(entry.apiToken.createdAt))}
          </p>
        )}
      </div>
    ),
    fixed: true,
    priority: true,
  },
  { id: 'time', header: t.debt.time, cell: (entry) => formatVnDateTime(entry.createdAt) },
  {
    id: 'amount',
    header: t.debt.amount,
    // Dấu cộng/trừ nói chiều tăng giảm, không dựa vào màu.
    cell: (entry) => `${entry.amount > 0 ? '+' : ''}${formatMoney(entry.amount)}`,
    numeric: true,
  },
  {
    id: 'balanceAfter',
    header: t.debt.balanceAfter,
    cell: (entry) => formatMoney(entry.balanceAfter),
    numeric: true,
  },
  { id: 'store', header: t.debt.store, cell: (entry) => entry.storeName },
  { id: 'author', header: t.debt.author, cell: (entry) => entry.createdByName },
]

/** F8: từng dòng phát sinh nợ, thu nợ, điều chỉnh, kèm dư nợ sau; mới nhất trước. */
export function DebtLedger({ customerId }: Readonly<{ customerId: string }>) {
  const [page, setPage] = useState(1)
  const [{ pageSize }] = useTablePrefs(STORAGE_KEY)
  const { data, error, refetch, isPlaceholderData } = useDebtLedger(customerId, { page, pageSize })
  return (
    <DataTable
      storageKey={STORAGE_KEY}
      label={t.debt.ledger}
      columns={columns}
      rows={data?.items}
      getRowId={(entry) => entry.id}
      error={error}
      onRetry={() => void refetch()}
      emptyText={t.debt.ledgerEmpty}
      server={{
        page,
        total: data?.total ?? 0,
        stale: isPlaceholderData,
        // Sổ chỉ có một thứ tự nên không cột nào bấm sắp xếp được.
        sort: { id: 'time', desc: true },
        sortable: [],
        onPageChange: setPage,
        onSortChange: () => undefined,
      }}
    />
  )
}
