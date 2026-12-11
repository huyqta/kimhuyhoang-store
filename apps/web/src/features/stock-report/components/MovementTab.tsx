'use client'

import { StockMovementReportQuery, toVnDateString, vnMonthRange } from '@kimhuyhoang/shared'
import { useState } from 'react'
import { DataTable } from '../../../components/layout/data-table'
import { DateInput } from '../../../components/ui/date-input'
import { t } from '../../../i18n/vi'
import { type Period, type StockReportFilters, useStockMovements } from '../queries'
import { movementColumns, searchTextOf } from './StockColumns'

/** Mặc định: từ đầu tháng đến hôm nay (giờ Việt Nam). */
function thisMonth(): Period {
  const now = Date.now()
  return { from: vnMonthRange(now).from, to: toVnDateString(now) }
}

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
        <DateInput
          label={t.stockReport.from}
          value={period.from}
          onCommit={(from) => {
            setPeriod({ ...period, from })
          }}
        />
        <DateInput
          label={t.stockReport.to}
          value={period.to}
          onCommit={(to) => {
            setPeriod({ ...period, to })
          }}
        />
      </div>
      {StockMovementReportQuery.safeParse(period).success ? (
        <MovementTable filters={filters} period={period} />
      ) : (
        <p className="text-muted">{t.stockReport.invalidPeriod}</p>
      )}
    </>
  )
}
