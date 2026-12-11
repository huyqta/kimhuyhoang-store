'use client'

import { StockMovementReportQuery } from '@kimhuyhoang/shared'
import { useState } from 'react'
import { DataTable } from '../../../components/layout/data-table'
import { type Period, PeriodInputs, thisMonth } from '../../../components/ui/period-inputs'
import { t } from '../../../i18n/vi'
import { type StockReportFilters, useStockMovements } from '../queries'
import { movementColumns, searchTextOf } from './StockColumns'

function MovementTable({ filters, period }: Readonly<{ filters: StockReportFilters; period: Period }>) {
  const { data, error, refetch, isPlaceholderData } = useStockMovements(filters, period)
  return (
    <DataTable
      storageKey="stock-movements"
      label={t.stockReport.movementTab}
      columns={movementColumns}
      // Đang tải kỳ hoặc bộ lọc mới: không hiện số của lần chọn trước dưới ngày mới.
      rows={isPlaceholderData ? undefined : data}
      getRowId={(line) => line.id}
      error={error}
      onRetry={() => void refetch()}
      emptyText={t.stockReport.movementEmpty}
      complete
      search={{ label: t.stockReport.search, text: searchTextOf }}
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
