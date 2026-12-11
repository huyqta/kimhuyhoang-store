'use client'

import { DEBT_AGES, formatMoney } from '@kimhuyhoang/shared'
import { DataTable } from '../../../components/layout/data-table'
import { ExportButton } from '../../../components/ui/export-button'
import { StatCard } from '../../../components/ui/stat-card'
import { t } from '../../../i18n/vi'
import { outstandingSheets } from '../excel'
import { useDebtReport } from '../queries'
import { outstandingColumns } from './columns'

const text = t.debtReport

/** Nợ phải thu tại thời điểm xem, theo tuổi nợ và theo cửa hàng. */
export function Outstanding({ storeId }: Readonly<{ storeId: string | undefined }>) {
  const { data, error, refetch, isPlaceholderData } = useDebtReport(storeId)
  // Đang tải cửa hàng mới: không hiện số của cửa hàng trước.
  const report = isPlaceholderData ? undefined : data
  const money = (amount: number | undefined) => (amount === undefined ? '…' : formatMoney(amount))

  return (
    <>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard
          fill
          label={text.total}
          value={money(report?.total)}
          hint={storeId ? text.totalAtStoreHint : text.totalHint}
        />
        {DEBT_AGES.map((age) => (
          <StatCard
            key={age}
            fill
            label={text.aged(t.debt.ages[age])}
            value={money(report?.byAge[age])}
            hint={text.agedHint}
          />
        ))}
        {!storeId && (
          <StatCard
            fill
            label={text.uninvoiced}
            value={money(report?.uninvoiced)}
            hint={text.uninvoicedHint}
          />
        )}
      </div>
      <DataTable
        storageKey="debt-by-store"
        title={text.byStore}
        label={text.byStore}
        columns={outstandingColumns}
        rows={report?.stores}
        getRowId={(row) => row.storeId}
        error={error}
        onRetry={() => void refetch()}
        emptyText={text.byStoreEmpty}
        complete
        toolbar={
          <ExportButton
            name={text.byStore}
            fileName={t.excel.files.debt}
            sheets={report && (() => outstandingSheets(report, Boolean(storeId)))}
          />
        }
      />
    </>
  )
}
