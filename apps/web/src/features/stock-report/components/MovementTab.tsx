'use client'

import { StockMovementReportQuery } from '@kimhuyhoang/shared'
import { useState } from 'react'
import { DataTable } from '../../../components/layout/data-table'
import { ExportButton } from '../../../components/ui/export-button'
import { type Period, PeriodInputs, thisMonth } from '../../../components/ui/period-inputs'
import { t } from '../../../i18n/vi'
import { movementSheet } from '../excel'
import { type StockReportFilters, useStockMovements } from '../queries'
import { movementColumns, searchTextOf } from './StockColumns'

function MovementTable({ filters, period }: Readonly<{ filters: StockReportFilters; period: Period }>) {
  const { data, error, refetch, isPlaceholderData } = useStockMovements(filters, period)
  // Đang tải kỳ hoặc bộ lọc mới: không hiện số của lần chọn trước dưới ngày mới.
  const rows = isPlaceholderData ? undefined : data
  return (
    <DataTable
      storageKey="stock-movements"
      label={t.stockReport.movementTab}
      columns={movementColumns}
      rows={rows}
      getRowId={(line) => line.id}
      error={error}
      onRetry={() => void refetch()}
      emptyText={t.stockReport.movementEmpty}
      complete
      search={{ label: t.stockReport.search, text: searchTextOf }}
      toolbar={
        <ExportButton
          name={t.stockReport.movementTab}
          fileName={t.excel.files.stockMovements}
          period={period}
          hint={t.excel.wholeList}
          sheets={rows && (() => [movementSheet(rows)])}
        />
      }
    />
  )
}

/** F7: xuất – nhập – tồn theo kỳ. Chỉ Admin (R12). */
export function MovementTab({ filters }: Readonly<{ filters: StockReportFilters }>) {
  const [period, setPeriod] = useState(thisMonth)

  return (
    <>
      <div className="flex flex-wrap gap-3">
        <PeriodInputs period={period} onChange={setPeriod} />
      </div>
      {StockMovementReportQuery.safeParse(period).success ? (
        <MovementTable filters={filters} period={period} />
      ) : (
        <p className="text-muted">{t.stockReport.invalidPeriod}</p>
      )}
    </>
  )
}
