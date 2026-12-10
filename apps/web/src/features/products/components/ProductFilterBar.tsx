'use client'

import type { CategoryRow } from '@kimhuyhoang/shared'
import { SelectField } from '../../../components/ui/select-field'
import { TextField } from '../../../components/ui/text-field'
import { t } from '../../../i18n/vi'
import { CategoryOptions } from '../../categories/components/CategoryOptions'
import type { ProductFilters } from '../queries'

interface ProductFilterBarProps {
  filters: ProductFilters
  categories: CategoryRow[]
  onChange: (filters: ProductFilters) => void
}

export function ProductFilterBar({ filters, categories, onChange }: Readonly<ProductFilterBarProps>) {
  const set = (change: Partial<ProductFilters>) => {
    onChange({ ...filters, ...change })
  }
  return (
    <div role="search" className="grid w-full gap-3 sm:grid-cols-2 xl:flex xl:flex-wrap xl:items-end">
      <div className="sm:col-span-2 xl:w-80">
        <TextField
          label={t.products.search}
          type="search"
          autoComplete="off"
          maxLength={100}
          value={filters.q}
          onChange={(event) => {
            set({ q: event.target.value })
          }}
        />
      </div>
      <SelectField
        className="xl:w-52"
        label={t.products.category}
        value={filters.categoryId}
        onChange={(event) => {
          set({ categoryId: event.target.value })
        }}
      >
        <option value="">{t.products.allCategories}</option>
        <CategoryOptions rows={categories} />
      </SelectField>
      <SelectField
        className="xl:w-44"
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
    </div>
  )
}
