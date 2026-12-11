'use client'

import { DebtMovementQuery, formatMoney, REPORT_MAX_DAYS } from '@kimhuyhoang/shared'
import { useState } from 'react'
import { DataTable } from '../../../components/layout/data-table'
import { ExportButton } from '../../../components/ui/export-button'
import { type Period, PeriodInputs, thisMonth } from '../../../components/ui/period-inputs'
import { StatCard } from '../../../components/ui/stat-card'
import { t } from '../../../i18n/vi'
import { debtMovementSheet } from '../excel'
import { useDebtMovements } from '../queries'
import { movementColumns } from './columns'

const text = t.debtReport

function Figures({ period, storeId }: Readonly<{ period: Period; storeId: string | undefined }>) {
  const { data, error, refetch, isPlaceholderData } = useDebtMovements(period, storeId)
  const report = isPlaceholderData ? undefined : data
  const money = (amount: number | undefined) => (amount === undefined ? '…' : formatMoney(amount))

  return (
    <>
      <div className="grid gap-3 sm:grid-cols-2">
        <StatCard fill label={text.newDebt} value={money(report?.totals.newDebt)} hint={text.newDebtHint} />
        <StatCard
          fill
          label={text.collected}
          value={money(report?.totals.collected)}
          hint={text.collectedHint}
        />
      </div>
      <DataTable
        storageKey="debt-movements"
        title={text.movements}
        label={text.movements}
        columns={movementColumns}
        rows={report?.items}
        getRowId={(row) => row.storeId}
        error={error}
        onRetry={() => void refetch()}
        emptyText={text.movementsEmpty}
        complete
        toolbar={
          <ExportButton
            name={text.movements}
            fileName={t.excel.files.debtMovements}
            period={period}
            sheets={report && (() => [debtMovementSheet(report)])}
          />
        }
      />
    </>
  )
}

/** Nợ phát sinh và thu nợ trong một kỳ. */
export function Movements({ storeId }: Readonly<{ storeId: string | undefined }>) {
  const [period, setPeriod] = useState(thisMonth)
  return (
    <>
      <div className="flex flex-wrap gap-3">
        <PeriodInputs period={period} onChange={setPeriod} />
      </div>
      {DebtMovementQuery.safeParse(period).success ? (
        <Figures period={period} storeId={storeId} />
      ) : (
        <p className="text-muted">{t.salesReport.invalidPeriod(REPORT_MAX_DAYS)}</p>
      )}
    </>
  )
}
