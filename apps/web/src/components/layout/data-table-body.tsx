'use client'

import { formatCount } from '@kimhuyhoang/shared'
import type { Header, Row as TableRow, RowData } from '@tanstack/react-table'
import { ArrowDown, ArrowUp, ChevronRight, ChevronsUpDown } from 'lucide-react'
import type { ReactNode } from 'react'
import { t } from '../../i18n/vi'
import { cn } from '../ui/cn'
import type { DataColumn } from './data-table-types'
import type { features } from './data-table-features'
import type { Density } from './data-table-prefs'

type Features = typeof features

// Bảng → thẻ trên màn hình hẹp: mỗi ô một dòng "nhãn: giá trị" (nhãn lấy từ `data-label`); ô trống thì ẩn.
const CELL_CARD =
  'max-md:flex max-md:items-baseline max-md:justify-between max-md:gap-4 max-md:px-0 max-md:py-1 ' +
  'max-md:before:shrink-0 max-md:before:text-xs max-md:before:text-muted max-md:before:content-[attr(data-label)] max-md:empty:hidden'

const DENSITY = { compact: 'py-1.5', comfortable: 'py-2.5' } as const
const ARIA_SORT = { asc: 'ascending', desc: 'descending' } as const

function SortIcon({ direction }: Readonly<{ direction: false | 'asc' | 'desc' }>) {
  const Icon = direction === 'asc' ? ArrowUp : direction === 'desc' ? ArrowDown : ChevronsUpDown
  return <Icon aria-hidden className={cn('size-3.5', !direction && 'text-subtle')} />
}

function HeaderCell<Row extends RowData>({
  header,
  column,
}: Readonly<{ header: Header<Features, Row>; column: DataColumn<Row> | undefined }>) {
  const sorted = header.column.getIsSorted()
  return (
    <th
      scope="col"
      aria-sort={sorted ? ARIA_SORT[sorted] : undefined}
      className={cn(
        'sticky top-0 z-10 h-10 border-b border-line bg-canvas px-4 text-left text-xs font-semibold whitespace-nowrap text-muted',
        column?.numeric && 'text-right',
      )}
    >
      {header.column.getCanSort() ? (
        <button
          type="button"
          onClick={header.column.getToggleSortingHandler()}
          aria-label={t.table.sortBy(column?.header ?? '')}
          className="-mx-1 inline-flex items-center gap-1 rounded px-1 hover:text-ink focus-visible:outline-2 focus-visible:outline-brand"
        >
          {column?.header}
          <SortIcon direction={sorted} />
        </button>
      ) : (
        <span className={cn(column?.id === 'actions' && 'sr-only')}>{column?.header}</span>
      )}
    </th>
  )
}

interface RowProps<Row extends RowData> {
  row: TableRow<Features, Row>
  byId: Map<string, DataColumn<Row>>
  density: Density
}

/** Dòng nhóm: nút mở/đóng ở ô đầu, tổng của các cột có `aggregate`. */
function GroupRow<Row extends RowData>({ row, byId, density }: Readonly<RowProps<Row>>) {
  const leaves = row.getLeafRows().map((leaf) => leaf.original)
  const groupColumn = row.groupingColumnId ? byId.get(row.groupingColumnId) : undefined
  const value = typeof row.groupingValue === 'string' && row.groupingValue ? row.groupingValue : t.table.blank
  const label = `${groupColumn?.header ?? ''}: ${value}`
  const expanded = row.getIsExpanded()

  return (
    <tr className="border-b border-line bg-fill/60 max-md:block max-md:px-4 max-md:py-2">
      {row.getVisibleCells().map((cell, index) => {
        const column = byId.get(cell.column.id)
        if (index === 0) {
          return (
            <td key={cell.id} className={cn('px-4 max-md:block max-md:px-0', DENSITY[density])}>
              <button
                type="button"
                aria-expanded={expanded}
                onClick={row.getToggleExpandedHandler()}
                className="inline-flex items-center gap-1.5 rounded font-semibold hover:text-brand focus-visible:outline-2 focus-visible:outline-brand"
              >
                <ChevronRight
                  aria-hidden
                  className={cn(
                    'size-4 transition-transform motion-reduce:transition-none',
                    expanded && 'rotate-90',
                  )}
                />
                {t.table.groupToggle(label, formatCount(leaves.length))}
              </button>
            </td>
          )
        }
        return (
          <td
            key={cell.id}
            data-label={column?.aggregate ? column.header : undefined}
            className={cn(
              'px-4 font-semibold',
              DENSITY[density],
              CELL_CARD,
              column?.numeric && 'text-right whitespace-nowrap tabular-nums',
            )}
          >
            {column?.aggregate?.(leaves)}
          </td>
        )
      })}
    </tr>
  )
}

function DataRow<Row extends RowData>({ row, byId, density }: Readonly<RowProps<Row>>) {
  return (
    // `relative`: liên kết phủ dòng (`after:absolute after:inset-0`) của bảng phiếu bám theo dòng.
    <tr className="relative border-b border-line last:border-b-0 hover:bg-canvas max-md:block max-md:px-4 max-md:py-3">
      {row.getVisibleCells().map((cell, index) => {
        const column = byId.get(cell.column.id)
        if (!column) return null
        return (
          <td
            key={cell.id}
            data-label={column.priority || column.id === 'actions' ? undefined : column.header}
            className={cn(
              'px-4 align-middle',
              DENSITY[density],
              CELL_CARD,
              // Dòng con của một nhóm thụt vào cho thấy thuộc nhóm phía trên.
              index === 0 && row.depth > 0 && 'md:pl-10',
              column.numeric && 'text-right whitespace-nowrap tabular-nums',
              column.priority && 'max-md:block max-md:pb-1.5 max-md:text-base',
              column.id === 'actions' && 'whitespace-nowrap max-md:justify-end md:w-px',
              column.className,
            )}
          >
            {column.cell(row.original)}
          </td>
        )
      })}
    </tr>
  )
}

interface BodyProps<Row extends RowData> {
  label: string
  headers: Header<Features, Row>[]
  rows: TableRow<Features, Row>[]
  byId: Map<string, DataColumn<Row>>
  density: Density
}

/** Phần `<table>`: tiêu đề dính khi cuộn, dòng nhóm và dòng dữ liệu. */
export function DataTableBody<Row extends RowData>({
  label,
  headers,
  rows,
  byId,
  density,
}: Readonly<BodyProps<Row>>): ReactNode {
  return (
    // Khung cuộn riêng cao tối đa 40rem để tiêu đề cột dính trên cùng khi cuộn danh sách dài.
    <div className="overflow-x-auto md:max-h-160 md:overflow-y-auto">
      <table aria-label={label} className="w-full border-collapse text-sm">
        {/* Màn hẹp: ẩn hẳn để nút sắp xếp không nhận Tab khi không thấy; nhãn cột đi theo `data-label`. */}
        <thead className="max-md:hidden">
          <tr>
            {headers.map((header) => (
              <HeaderCell key={header.id} header={header} column={byId.get(header.column.id)} />
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) =>
            row.getIsGrouped() ? (
              <GroupRow key={row.id} row={row} byId={byId} density={density} />
            ) : (
              <DataRow key={row.id} row={row} byId={byId} density={density} />
            ),
          )}
        </tbody>
      </table>
    </div>
  )
}
