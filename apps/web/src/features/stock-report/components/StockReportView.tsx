'use client'

import { flattenCategoryTree, formatMoney } from '@kimhuyhoang/shared'
import { useSearchParams } from 'next/navigation'
import { useMemo, useState } from 'react'
import { DataTable } from '../../../components/layout/data-table'
import { PageHeader } from '../../../components/layout/page-header'
import { LoadError } from '../../../components/ui/load-error'
import { StatCard } from '../../../components/ui/stat-card'
import { Tabs } from '../../../components/ui/tabs'
import { t } from '../../../i18n/vi'
import { useCurrentUser } from '../../auth/queries'
import { useCategories } from '../../categories/queries'
import { useStoreChoices } from '../../stores/queries'
import {
  type StockReportFilters,
  useLowStock,
  useReportWarehouses,
  useStockLines,
  useStockValue,
} from '../queries'
import { LOW_STOCK_PARAM } from '../links'
import { MovementTab } from './MovementTab'
import { lowStockColumns, searchTextOf, stockColumns } from './StockColumns'
import { StockReportFilterBar } from './StockReportFilterBar'

const NO_FILTERS: StockReportFilters = { storeId: undefined, warehouseId: undefined, categoryId: undefined }

function TotalValue({ filters }: Readonly<{ filters: StockReportFilters }>) {
  const { data, error, refetch, isPlaceholderData } = useStockValue(filters)
  if (error) return <LoadError error={error} onRetry={() => void refetch()} />
  // Đang tải bộ lọc mới: không hiện tổng của bộ lọc trước.
  const total = data && !isPlaceholderData ? formatMoney(data.totalValue) : '…'
  return <StatCard label={t.stockReport.totalValue} value={total} hint={t.stockReport.totalValueHint} />
}

function StockTab({ filters, showCost }: Readonly<{ filters: StockReportFilters; showCost: boolean }>) {
  const { data, error, refetch } = useStockLines(filters)
  const columns = useMemo(() => stockColumns(showCost), [showCost])

  return (
    <>
      {showCost && <TotalValue filters={filters} />}
      <DataTable
        storageKey="stock-report"
        label={t.stockReport.stockTab}
        columns={columns}
        rows={data}
        getRowId={(line) => line.id}
        error={error}
        onRetry={() => void refetch()}
        emptyText={t.stockReport.stockEmpty}
        complete
        search={{ label: t.stockReport.search, text: searchTextOf }}
      />
    </>
  )
}

function LowStockTab({ filters }: Readonly<{ filters: StockReportFilters }>) {
  const { data, error, refetch } = useLowStock(filters)
  return (
    <DataTable
      storageKey="low-stock"
      label={t.stockReport.lowStockTab}
      columns={lowStockColumns}
      rows={data}
      getRowId={(line) => line.id}
      error={error}
      onRetry={() => void refetch()}
      emptyText={t.stockReport.lowStockEmpty}
      complete
      search={{ label: t.stockReport.search, text: searchTextOf }}
    />
  )
}

/**
 * F7: tồn hiện tại theo kho. Nhân viên chỉ thấy kho của cửa hàng đang làm việc, không có giá vốn và báo
 * cáo theo kỳ (R12).
 */
export function StockReportView() {
  const isAdmin = useCurrentUser().data?.role === 'ADMIN'
  const stores = useStoreChoices().data?.items ?? []
  const warehouses = useReportWarehouses().data
  const categoryRows = useCategories().data
  const categories = useMemo(() => flattenCategoryTree(categoryRows ?? []), [categoryRows])
  const [chosen, setChosen] = useState(NO_FILTERS)
  const openLowStock = useSearchParams().get('tab') === LOW_STOCK_PARAM

  const choosable = (warehouses ?? []).filter((w) => !chosen.storeId || w.storeId === chosen.storeId)
  // Vừa đổi cửa hàng đang làm việc: bỏ kho không còn trong danh sách, nếu không API báo không tìm thấy.
  const filters =
    warehouses && !choosable.some((w) => w.id === chosen.warehouseId)
      ? { ...chosen, warehouseId: undefined }
      : chosen

  return (
    <>
      <PageHeader title={t.nav.reports} />
      <StockReportFilterBar
        filters={filters}
        onChange={setChosen}
        stores={isAdmin ? stores : null}
        warehouses={choosable}
        categories={categories}
      />
      <Tabs
        label={t.stockReport.tabs}
        defaultTab={openLowStock ? t.stockReport.lowStockTab : undefined}
        tabs={[
          {
            title: t.stockReport.stockTab,
            content: <StockTab filters={filters} showCost={isAdmin} />,
          },
          { title: t.stockReport.lowStockTab, content: <LowStockTab filters={filters} /> },
          ...(isAdmin
            ? [{ title: t.stockReport.movementTab, content: <MovementTab filters={filters} /> }]
            : []),
        ]}
      />
    </>
  )
}
