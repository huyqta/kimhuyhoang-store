'use client'

import { SelectField } from '../../../components/ui/select-field'
import { t } from '../../../i18n/vi'
import type { ProductFilters } from '../queries'

interface ProductFilterBarProps {
  filters: ProductFilters
  onChange: (filters: ProductFilters) => void
}

/** Bộ lọc cần tải lại từ server (trạng thái, sắp hết theo tồn kho); tìm và nhóm hàng lọc ngay trên bảng. */
export function ProductFilterBar({ filters, onChange }: Readonly<ProductFilterBarProps>) {
  const set = (change: Partial<ProductFilters>) => {
    onChange({ ...filters, ...change })
  }
  return (
    <>
      <SelectField
        className="w-48"
        label={t.products.status}
        value={filters.status}
        onChange={(event) => {
          set({ status: event.target.value as ProductFilters['status'] })
        }}
      >
        <option value="active">{t.products.statuses.active}</option>
        <option value="inactive">{t.products.statuses.inactive}</option>
        <option value="all">{t.products.statuses.all}</option>
      </SelectField>
      <label className="flex h-9 items-center gap-2 text-sm touch:h-11">
        <input
          type="checkbox"
          className="size-4 accent-brand touch:size-5"
          checked={filters.lowStock}
          onChange={(event) => {
            set({ lowStock: event.target.checked })
          }}
        />
        {t.products.lowStock}
      </label>
    </>
  )
}
