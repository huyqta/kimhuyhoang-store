'use client'

import { formatCount } from '@kimhuyhoang/shared'
import type { RowData } from '@tanstack/react-table'
import { ChevronDown, Columns3, Group, Rows3 } from 'lucide-react'
import { Button } from '../ui/button'
import { DropdownCheckItem, DropdownMenu, DropdownRadioGroup, DropdownRadioItem } from '../ui/dropdown-menu'
import { t } from '../../i18n/vi'
import { type GridColumn, PATH_SEPARATOR } from './data-table-features'
import type { Density } from './data-table-prefs'

const NO_GROUPING = ''

/** Giá trị lọc đang chọn của một cột (mảng chuỗi do DataTable đặt). */
function selectedValues<Row extends RowData>(column: GridColumn<Row>): string[] {
  const value = column.getFilterValue()
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : []
}

interface FacetFilterProps<Row extends RowData> {
  column: GridColumn<Row>
  header: string
  /** Giá trị dạng cây "Cha › Con": hiện cả nhóm cha, số đếm gồm cả nhóm con. */
  hierarchical: boolean
}

/** Thêm các nhóm cha (kể cả cha không có dòng trực tiếp); số đếm của cha cộng cả cây con. */
function withAncestors(facets: [string, number][], hierarchical: boolean): [string, number][] {
  if (!hierarchical) return facets
  const totals = new Map<string, number>()
  for (const [value, count] of facets) {
    const parts = value.split(PATH_SEPARATOR)
    parts.forEach((_, index) => {
      const prefix = parts.slice(0, index + 1).join(PATH_SEPARATOR)
      totals.set(prefix, (totals.get(prefix) ?? 0) + count)
    })
  }
  return [...totals.entries()]
}

/** Lọc theo cột dạng chip: tick nhiều giá trị, mỗi giá trị kèm số dòng (theo các bộ lọc khác). */
export function FacetFilter<Row extends RowData>({
  column,
  header,
  hierarchical,
}: Readonly<FacetFilterProps<Row>>) {
  const selected = selectedValues(column)
  const facets = withAncestors(
    [...column.getFacetedUniqueValues().entries()].filter(
      (entry): entry is [string, number] => typeof entry[0] === 'string',
    ),
    hierarchical,
  ).sort(([a], [b]) => a.localeCompare(b, 'vi'))
  // Giá trị đã chọn mà không còn dòng nào (do lọc khác) vẫn phải hiện để bỏ chọn được.
  const missing = selected.filter((value) => !facets.some(([facet]) => facet === value))
  const options: [string, number][] = [...facets, ...missing.map((value): [string, number] => [value, 0])]

  return (
    <DropdownMenu
      label={t.table.filterMenu(header)}
      trigger={
        <Button variant={selected.length > 0 ? 'secondary' : 'outline'}>
          {header}
          {selected.length > 0 && (
            <span className="rounded-full bg-brand px-1.5 text-xs font-semibold text-on-brand tabular-nums">
              <span className="sr-only">{t.table.selectedCount(formatCount(selected.length))}</span>
              <span aria-hidden>{formatCount(selected.length)}</span>
            </span>
          )}
          <ChevronDown aria-hidden className="size-4 text-muted" />
        </Button>
      }
    >
      <div className="max-h-72 overflow-y-auto">
        {options.map(([value, count]) => (
          <DropdownCheckItem
            key={value}
            checked={selected.includes(value)}
            onCheckedChange={(checked) => {
              column.setFilterValue(
                checked ? [...selected, value] : selected.filter((item) => item !== value),
              )
            }}
          >
            <span className="flex flex-1 items-center justify-between gap-4">
              <span>{value || t.table.blank}</span>
              <span className="text-xs text-muted tabular-nums">{formatCount(count)}</span>
            </span>
          </DropdownCheckItem>
        ))}
      </div>
    </DropdownMenu>
  )
}

interface GroupMenuProps {
  options: { id: string; header: string }[]
  value: string | undefined
  onChange: (columnId: string | undefined) => void
}

export function GroupMenu({ options, value, onChange }: Readonly<GroupMenuProps>) {
  const current = options.find((option) => option.id === value)
  return (
    <DropdownMenu
      label={t.table.groupByMenu}
      trigger={
        <Button variant={current ? 'secondary' : 'outline'}>
          <Group aria-hidden className="size-4" />
          {current ? `${t.table.groupBy}: ${current.header}` : t.table.groupBy}
        </Button>
      }
    >
      <DropdownRadioGroup
        value={value ?? NO_GROUPING}
        onValueChange={(next) => {
          onChange(next === NO_GROUPING ? undefined : next)
        }}
      >
        <DropdownRadioItem value={NO_GROUPING}>{t.table.noGrouping}</DropdownRadioItem>
        {options.map((option) => (
          <DropdownRadioItem key={option.id} value={option.id}>
            {option.header}
          </DropdownRadioItem>
        ))}
      </DropdownRadioGroup>
    </DropdownMenu>
  )
}

export function DensityMenu({
  value,
  onChange,
}: Readonly<{ value: Density; onChange: (value: Density) => void }>) {
  return (
    <DropdownMenu
      label={t.table.density}
      trigger={
        <Button variant="outline" size="icon" aria-label={t.table.density}>
          <Rows3 aria-hidden className="size-4.5" />
        </Button>
      }
    >
      <DropdownRadioGroup
        value={value}
        onValueChange={(next) => {
          onChange(next === 'compact' ? 'compact' : 'comfortable')
        }}
      >
        <DropdownRadioItem value="comfortable">{t.table.densityComfortable}</DropdownRadioItem>
        <DropdownRadioItem value="compact">{t.table.densityCompact}</DropdownRadioItem>
      </DropdownRadioGroup>
    </DropdownMenu>
  )
}

interface ColumnsMenuProps<Row extends RowData> {
  columns: GridColumn<Row>[]
  headerOf: (columnId: string) => string
}

export function ColumnsMenu<Row extends RowData>({ columns, headerOf }: Readonly<ColumnsMenuProps<Row>>) {
  return (
    <DropdownMenu
      label={t.table.columnsMenu}
      trigger={
        <Button variant="outline">
          <Columns3 aria-hidden className="size-4" />
          {t.table.columns}
        </Button>
      }
    >
      {columns.map((column) => (
        <DropdownCheckItem
          key={column.id}
          checked={column.getIsVisible()}
          onCheckedChange={(visible) => {
            column.toggleVisibility(visible)
          }}
        >
          {headerOf(column.id)}
        </DropdownCheckItem>
      ))}
    </DropdownMenu>
  )
}
