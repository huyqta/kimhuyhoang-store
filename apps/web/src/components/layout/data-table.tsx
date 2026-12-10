'use client'

import {
  type ColumnDef,
  type RowData,
  columnVisibilityFeature,
  createSortedRowModel,
  rowSortingFeature,
  sortFn_alphanumeric,
  tableFeatures,
  useTable,
} from '@tanstack/react-table'
import { ArrowDown, ArrowUp, ChevronsUpDown, Columns3 } from 'lucide-react'
import { useId, useMemo, type ReactNode } from 'react'
import { t } from '../../i18n/vi'
import { Button } from '../ui/button'
import { cn } from '../ui/cn'
import { DropdownCheckItem, DropdownMenu } from '../ui/dropdown-menu'
import { LoadError } from '../ui/load-error'

export interface DataColumn<Row> {
  id: string
  header: string
  cell: (row: Row) => ReactNode
  /** Tiền, số lượng: căn phải, chữ số đều (docs/conventions/ui.md §2). */
  numeric?: boolean
  /** Có thì sắp xếp được theo giá trị này (khi bảng bật `sortable`). */
  sortValue?: (row: Row) => string | number
  /** Ẩn sẵn; người dùng bật lại trong menu Cột. */
  hidden?: boolean
  /** Cột luôn hiện (tên, thao tác): không có trong menu Cột. */
  fixed?: boolean
  /** Trên điện thoại: dòng tiêu đề của thẻ, không kèm nhãn cột. */
  priority?: boolean
  className?: string
}

interface DataTableProps<Row extends RowData> {
  /** Tiêu đề thẻ (h2) khi một trang có nhiều bảng. */
  title?: string
  /** Tên của bảng cho trình đọc màn hình và E2E (`getByRole('table', { name })`). */
  label: string
  columns: DataColumn<Row>[]
  /** `undefined` khi đang tải lần đầu. */
  rows: Row[] | undefined
  getRowId: (row: Row) => string
  error?: unknown
  onRetry?: () => void
  emptyText: string
  /** Chỉ bật khi đã có đủ dữ liệu: sắp xếp phần đã tải của danh sách phân trang sẽ gây hiểu sai. */
  sortable?: boolean
  /** Ô tìm, bộ lọc – nằm trên bảng, bên trái nút chọn cột. */
  toolbar?: ReactNode
  /** Dưới bảng: "Tải thêm", tổng số… */
  footer?: ReactNode
}

const features = tableFeatures({
  columnVisibilityFeature,
  rowSortingFeature,
  sortedRowModel: createSortedRowModel(),
  sortFns: { alphanumeric: sortFn_alphanumeric },
})

// Bảng → thẻ trên màn hình hẹp: mỗi ô một dòng "nhãn: giá trị" (nhãn lấy từ `data-label`); ô trống thì ẩn.
const CELL_CARD =
  'max-md:flex max-md:items-baseline max-md:justify-between max-md:gap-4 max-md:px-0 max-md:py-1 ' +
  'max-md:before:shrink-0 max-md:before:text-xs max-md:before:text-muted max-md:before:content-[attr(data-label)] max-md:empty:hidden'

function SortIcon({ direction }: Readonly<{ direction: false | 'asc' | 'desc' }>) {
  const Icon = direction === 'asc' ? ArrowUp : direction === 'desc' ? ArrowDown : ChevronsUpDown
  return <Icon aria-hidden className={cn('size-3.5', !direction && 'text-subtle')} />
}

const ARIA_SORT = { asc: 'ascending', desc: 'descending' } as const

/** Bảng dữ liệu dùng chung (docs/conventions/ui.md §5): tải / lỗi / rỗng, ẩn cột, sắp xếp, thẻ trên điện thoại. */
export function DataTable<Row extends RowData>({
  title,
  label,
  columns,
  rows,
  getRowId,
  error,
  onRetry,
  emptyText,
  sortable = false,
  toolbar,
  footer,
}: Readonly<DataTableProps<Row>>) {
  const titleId = useId()
  const byId = useMemo(() => new Map(columns.map((column) => [column.id, column])), [columns])
  const tableColumns = useMemo(
    () =>
      columns.map((column): ColumnDef<typeof features, Row> => ({
        id: column.id,
        header: column.header,
        accessorFn: (row) => column.sortValue?.(row) ?? '',
        enableSorting: sortable && Boolean(column.sortValue),
        enableHiding: !column.fixed,
        // Số so sánh mặc định; chữ so theo kiểu tự nhiên ("SP2" trước "SP10").
        ...(!column.numeric && { sortFn: 'alphanumeric' as const }),
      })),
    [columns, sortable],
  )
  const initialVisibility = useMemo(
    () => Object.fromEntries(columns.filter((c) => c.hidden).map((c) => [c.id, false])),
    [columns],
  )
  const data = useMemo(() => rows ?? [], [rows])
  const table = useTable({
    features,
    columns: tableColumns,
    data,
    getRowId,
    // Một cột sắp xếp mỗi lúc: aria-sort chỉ nên có trên một tiêu đề.
    enableMultiSort: false,
    initialState: { columnVisibility: initialVisibility },
  })

  const hideable = table.getAllLeafColumns().filter((column) => column.getCanHide())
  const headers = table.getHeaderGroups()[0]?.headers ?? []

  let body: ReactNode
  if (!rows) {
    body = error ? (
      <div className="p-4">
        <LoadError error={error} onRetry={() => onRetry?.()} />
      </div>
    ) : (
      <div role="status" className="space-y-px p-4 motion-safe:animate-pulse">
        <span className="sr-only">{t.common.loading}</span>
        {[0, 1, 2, 3].map((key) => (
          <div key={key} className="h-10 rounded-md bg-fill" />
        ))}
      </div>
    )
  } else if (rows.length === 0) {
    body = <p className="px-4 py-10 text-center text-muted">{emptyText}</p>
  } else {
    body = (
      <div className="overflow-x-auto">
        <table aria-label={label} className="w-full border-collapse text-sm">
          <thead className="max-md:hidden">
            <tr className="border-b border-line bg-canvas">
              {headers.map((header) => {
                const column = byId.get(header.column.id)
                const sorted = header.column.getIsSorted()
                return (
                  <th
                    key={header.id}
                    scope="col"
                    aria-sort={sorted ? ARIA_SORT[sorted] : undefined}
                    className={cn(
                      'h-10 px-4 text-left text-xs font-semibold whitespace-nowrap text-muted',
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
                      <span className={cn(column?.fixed && column.id === 'actions' && 'sr-only')}>
                        {column?.header}
                      </span>
                    )}
                  </th>
                )
              })}
            </tr>
          </thead>
          <tbody>
            {table.getRowModel().rows.map((row) => (
              <tr
                key={row.id}
                className="border-b border-line last:border-b-0 hover:bg-canvas max-md:block max-md:px-4 max-md:py-3"
              >
                {row.getVisibleCells().map((cell) => {
                  const column = byId.get(cell.column.id)
                  if (!column) return null
                  return (
                    <td
                      key={cell.id}
                      data-label={column.priority || column.id === 'actions' ? undefined : column.header}
                      className={cn(
                        'px-4 py-2.5 align-middle',
                        CELL_CARD,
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
            ))}
          </tbody>
        </table>
      </div>
    )
  }

  return (
    <section
      aria-labelledby={title ? titleId : undefined}
      className="rounded-lg border border-line bg-surface shadow-xs"
    >
      <div className="flex flex-wrap items-end gap-3 border-b border-line p-3 sm:px-4">
        {title && (
          <h2 id={titleId} className="mr-auto self-center text-base font-semibold">
            {title}
          </h2>
        )}
        <div className={cn('flex min-w-0 flex-wrap items-end gap-3', !title && 'flex-1')}>{toolbar}</div>
        {hideable.length > 0 && (
          <DropdownMenu
            label={t.table.columnsMenu}
            trigger={
              <Button variant="outline">
                <Columns3 aria-hidden className="size-4" />
                {t.table.columns}
              </Button>
            }
          >
            {hideable.map((column) => (
              <DropdownCheckItem
                key={column.id}
                checked={column.getIsVisible()}
                onCheckedChange={(visible) => {
                  column.toggleVisibility(visible)
                }}
              >
                {byId.get(column.id)?.header}
              </DropdownCheckItem>
            ))}
          </DropdownMenu>
        )}
      </div>
      {body}
      {footer && (
        <div className="flex flex-wrap items-center gap-3 border-t border-line p-3 sm:px-4">{footer}</div>
      )}
    </section>
  )
}
