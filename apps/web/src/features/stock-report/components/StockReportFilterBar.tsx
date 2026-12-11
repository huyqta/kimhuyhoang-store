'use client'

import type { CategoryRow, StockReportWarehouses, StoreChoices } from '@kimhuyhoang/shared'
import { SelectField } from '../../../components/ui/select-field'
import { t } from '../../../i18n/vi'
import { CategoryOptions } from '../../categories/components/CategoryOptions'
import type { StockReportFilters } from '../queries'

interface FilterBarProps {
  filters: StockReportFilters
  onChange: (filters: StockReportFilters) => void
  /** `null`: không được chọn cửa hàng (nhân viên – R12). */
  stores: StoreChoices['items'] | null
  warehouses: StockReportWarehouses['items']
  categories: CategoryRow[]
  /** Báo cáo bán hàng và công nợ chỉ lọc theo cửa hàng. */
  storeOnly: boolean
}

export function StockReportFilterBar({
  filters,
  onChange,
  stores,
  warehouses,
  categories,
  storeOnly,
}: Readonly<FilterBarProps>) {
  const set = (change: Partial<StockReportFilters>) => {
    onChange({ ...filters, ...change })
  }
  return (
    <div className="flex flex-wrap gap-3">
      {stores && (
        <SelectField
          className="w-52"
          label={t.stockReport.store}
          value={filters.storeId ?? ''}
          onChange={(event) => {
            // Kho đang chọn có thể không thuộc cửa hàng mới.
            set({ storeId: event.target.value || undefined, warehouseId: undefined })
          }}
        >
          <option value="">{t.stockReport.allStores}</option>
          {stores.map((store) => (
            <option key={store.id} value={store.id}>
              {store.name}
            </option>
          ))}
        </SelectField>
      )}
      {!storeOnly && (
        <>
          <SelectField
            className="w-52"
            label={t.stockReport.warehouse}
            value={filters.warehouseId ?? ''}
            onChange={(event) => {
              set({ warehouseId: event.target.value || undefined })
            }}
          >
            <option value="">{t.stockReport.allWarehouses}</option>
            {warehouses.map((warehouse) => (
              <option key={warehouse.id} value={warehouse.id}>
                {warehouse.name}
              </option>
            ))}
          </SelectField>
          <SelectField
            className="w-52"
            label={t.stockReport.category}
            value={filters.categoryId ?? ''}
            onChange={(event) => {
              set({ categoryId: event.target.value || undefined })
            }}
          >
            <option value="">{t.stockReport.allCategories}</option>
            <CategoryOptions rows={categories} />
          </SelectField>
        </>
      )}
    </div>
  )
}
