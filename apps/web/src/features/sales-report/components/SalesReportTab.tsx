'use client'

import {
  formatMoney,
  REPORT_MAX_DAYS,
  SalesReportGroup,
  SalesReportQuery,
  TOP_PRODUCTS_LIMIT,
} from '@kimhuyhoang/shared'
import { useMemo, useState } from 'react'
import { DataTable } from '../../../components/layout/data-table'
import { ExportButton } from '../../../components/ui/export-button'
import { PeriodInputs, thisMonth } from '../../../components/ui/period-inputs'
import { SelectField } from '../../../components/ui/select-field'
import { StatCard } from '../../../components/ui/stat-card'
import { t } from '../../../i18n/vi'
import { salesSheet, topProductsSheet } from '../excel'
import { type SalesReportFilters, useSalesReport, useTopProducts } from '../queries'
import { salesColumns, topProductColumns } from './columns'

const text = t.salesReport

function Summary({ filters, groupBy }: Readonly<{ filters: SalesReportFilters; groupBy: SalesReportGroup }>) {
  const { data, error, refetch, isPlaceholderData } = useSalesReport(filters, groupBy)
  const columns = useMemo(() => salesColumns(groupBy), [groupBy])
  // Đang tải kỳ hoặc bộ lọc mới: không hiện số của lần chọn trước.
  const report = isPlaceholderData ? undefined : data
  const money = (amount: number | undefined) => (amount === undefined ? '…' : formatMoney(amount))

  return (
    <>
      <div className="grid gap-3 sm:grid-cols-3">
        <StatCard fill label={text.revenue} value={money(report?.totals.revenue)} hint={text.revenueHint} />
        <StatCard fill label={text.cost} value={money(report?.totals.cost)} hint={text.costHint} />
        <StatCard
          fill
          label={text.grossProfit}
          value={money(report?.totals.grossProfit)}
          hint={text.grossProfitHint}
        />
      </div>
      <DataTable
        storageKey="sales-report"
        label={text.tab}
        columns={columns}
        rows={report?.items}
        getRowId={(row) => row.key}
        error={error}
        onRetry={() => void refetch()}
        emptyText={text.empty}
        complete
        toolbar={
          <ExportButton
            name={text.tab}
            fileName={t.excel.files.sales}
            period={filters}
            sheets={report && (() => [salesSheet(report, groupBy)])}
          />
        }
      />
    </>
  )
}

function TopProductsTable({ filters }: Readonly<{ filters: SalesReportFilters }>) {
  const { data, error, refetch, isPlaceholderData } = useTopProducts(filters)
  const title = text.topTitle(TOP_PRODUCTS_LIMIT)
  const top = isPlaceholderData ? undefined : data
  return (
    <DataTable
      storageKey="top-products"
      title={title}
      label={title}
      columns={topProductColumns}
      rows={top?.items}
      getRowId={(row) => row.id}
      error={error}
      onRetry={() => void refetch()}
      emptyText={text.topEmpty}
      complete
      toolbar={
        <ExportButton
          name={title}
          fileName={t.excel.files.topProducts}
          period={filters}
          sheets={top && (() => [topProductsSheet(top)])}
        />
      }
    />
  )
}

/** F7: doanh thu, giá vốn, lãi gộp và hàng bán chạy. Chỉ Admin (R12). */
export function SalesReportTab({ storeId }: Readonly<{ storeId: string | undefined }>) {
  const [period, setPeriod] = useState(thisMonth)
  const [groupBy, setGroupBy] = useState<SalesReportGroup>('day')
  const filters = { ...period, storeId }

  return (
    <>
      <div className="flex flex-wrap gap-3">
        <PeriodInputs period={period} onChange={setPeriod} />
        <SelectField
          className="w-40"
          label={text.groupBy}
          value={groupBy}
          onChange={(event) => {
            setGroupBy(SalesReportGroup.parse(event.target.value))
          }}
        >
          {SalesReportGroup.options.map((group) => (
            <option key={group} value={group}>
              {text.groups[group]}
            </option>
          ))}
        </SelectField>
      </div>
      {SalesReportQuery.safeParse(period).success ? (
        <>
          <Summary filters={filters} groupBy={groupBy} />
          <TopProductsTable filters={filters} />
        </>
      ) : (
        <p className="text-muted">{text.invalidPeriod(REPORT_MAX_DAYS)}</p>
      )}
    </>
  )
}
