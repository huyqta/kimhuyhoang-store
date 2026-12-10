'use client'

import { normalizeVietnamese } from '@kimhuyhoang/shared'
import {
  type ColumnDef,
  type ColumnFiltersState,
  type ExpandedState,
  type RowData,
  type Updater,
  type ColumnVisibilityState,
  useTable,
} from '@tanstack/react-table'
import { X } from 'lucide-react'
import { useDeferredValue, useEffect, useId, useMemo, useState, type ReactNode } from 'react'
import { t } from '../../i18n/vi'
import { Button } from '../ui/button'
import { LoadError } from '../ui/load-error'
import { TextField } from '../ui/text-field'
import { DataTableBody } from './data-table-body'
import type { DataColumn, ServerPaging, TableSort } from './data-table-types'
import { features } from './data-table-features'
import { DataTablePagination } from './data-table-pagination'
import { useTablePrefs } from './data-table-prefs'
import { ColumnsMenu, DensityMenu, FacetFilter, GroupMenu } from './data-table-toolbar'

export type { DataColumn } from './data-table-types'

interface DataTableProps<Row extends RowData> {
  /** Khoá nhớ cột ẩn/hiện, cỡ trang, mật độ (localStorage). Các bảng cùng loại dùng chung một khoá. */
  storageKey: string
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
  /**
   * `rows` là toàn bộ danh sách: bật sắp xếp, lọc chip, nhóm, phân trang trên trình duyệt.
   * Danh sách "Tải thêm" thì không bật – làm trên phần đã tải sẽ cho kết quả sai.
   */
  complete?: boolean
  /** Danh sách phân trang ở server; không dùng cùng `complete`. */
  server?: ServerPaging
  /**
   * Ô tìm nhanh trên trình duyệt (cần `complete`): mọi từ gõ vào (không dấu, thứ tự tuỳ ý)
   * phải có trong `text` của dòng. `alternative` cho cách viết khác của câu tìm (vd. số điện thoại chuẩn hoá).
   */
  search?: { label: string; text: (row: Row) => string; alternative?: (query: string) => string }
  /** Bộ lọc riêng của màn hình (gọi lại server), đặt sau ô tìm và chip lọc. */
  toolbar?: ReactNode
  /** Dưới bảng, cho danh sách chưa `complete`: "Tải thêm"… */
  footer?: ReactNode
}

const wordsOf = (text: string): string[] => normalizeVietnamese(text).split(/\s+/).filter(Boolean)

const resolve = <T,>(updater: Updater<T>, previous: T): T =>
  typeof updater === 'function' ? (updater as (old: T) => T)(previous) : updater

/** Bảng dữ liệu dùng chung (docs/conventions/ui.md §5): tìm, lọc, nhóm, phân trang, ẩn cột, thẻ trên điện thoại. */
export function DataTable<Row extends RowData>({
  storageKey,
  title,
  label,
  columns,
  rows,
  getRowId,
  error,
  onRetry,
  emptyText,
  complete = false,
  server,
  search,
  toolbar,
  footer,
}: Readonly<DataTableProps<Row>>) {
  const titleId = useId()
  const [prefs, setPrefs] = useTablePrefs(storageKey)
  const [query, setQuery] = useState('')
  const deferredQuery = useDeferredValue(query)
  const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>([])
  const [grouping, setGrouping] = useState<string[]>([])
  const [expanded, setExpanded] = useState<ExpandedState>(true)
  const [pageIndex, setPageIndex] = useState(0)

  const serverSortable = server?.sortable

  const byId = useMemo(() => new Map(columns.map((column) => [column.id, column])), [columns])
  const tableColumns = useMemo(
    () =>
      columns.map((column): ColumnDef<typeof features, Row> => {
        const value = column.facet ?? column.sortValue
        return {
          id: column.id,
          header: column.header,
          accessorFn: (row) => value?.(row) ?? '',
          enableSorting: serverSortable ? serverSortable.includes(column.id) : complete && Boolean(value),
          enableHiding: !column.fixed,
          enableColumnFilter: complete && Boolean(column.facet),
          enableGrouping: complete && Boolean(column.facet),
          filterFn: column.facetTree ? ('inSubtree' as const) : ('inSelection' as const),
          // Số so sánh mặc định; chữ so theo kiểu tự nhiên ("SP2" trước "SP10").
          ...(!column.numeric && { sortFn: 'alphanumeric' as const }),
        }
      }),
    [columns, complete, serverSortable],
  )
  const columnVisibility = useMemo<ColumnVisibilityState>(
    () => ({
      ...Object.fromEntries(columns.filter((c) => c.hidden).map((c) => [c.id, false])),
      ...prefs.visibility,
    }),
    [columns, prefs.visibility],
  )

  const searchText = search?.text
  const alternative = search?.alternative
  // Chuẩn hoá chữ tìm của mỗi dòng một lần cho mỗi lần đổi dữ liệu, không phải mỗi phím gõ.
  const haystacks = useMemo(
    () => (rows && searchText ? rows.map((row) => normalizeVietnamese(searchText(row))) : []),
    [rows, searchText],
  )
  const data = useMemo(() => {
    const all = rows ?? []
    const trimmed = deferredQuery.trim()
    if (!trimmed || !searchText) return all
    const queries = [wordsOf(trimmed), alternative ? wordsOf(alternative(trimmed)) : []].filter(
      (words) => words.length > 0,
    )
    return all.filter((_, index) => {
      const haystack = haystacks[index] ?? ''
      return queries.some((words) => words.every((word) => haystack.includes(word)))
    })
  }, [rows, deferredQuery, searchText, alternative, haystacks])

  const table = useTable({
    features,
    columns: tableColumns,
    data,
    getRowId,
    // Một cột sắp xếp mỗi lúc: aria-sort chỉ nên có trên một tiêu đề.
    enableMultiSort: false,
    // Giữ thứ tự cột khi nhóm; nhãn nhóm nằm ở ô đầu dòng nhóm.
    groupedColumnMode: false,
    // DataTable tự mở hết nhóm khi đổi cột nhóm; để TanStack tự đặt lại sẽ đóng hết ngay sau đó.
    autoResetExpanded: false,
    // Trang tự về 1 khi tìm/lọc/nhóm (xem bên dưới); không để TanStack đặt lại mỗi lần dữ liệu tải lại.
    autoResetPageIndex: false,
    // Khi nhóm, mỗi trang là một số nhóm, không cắt một nhóm ra hai trang.
    paginateExpandedRows: false,
    manualPagination: !complete,
    manualSorting: Boolean(server),
    // Server luôn sắp theo một cột, nên bấm tiếp chỉ đổi chiều.
    enableSortingRemoval: !server,
    ...(server && {
      onSortingChange: (updater: Updater<TableSort[]>) => {
        const [next] = resolve(updater, [server.sort])
        if (next) server.onSortChange(next)
      },
    }),
    state: {
      ...(server && { sorting: [server.sort] }),
      columnVisibility,
      columnFilters,
      grouping,
      expanded,
      pagination: { pageIndex, pageSize: prefs.pageSize },
    },
    onColumnVisibilityChange: (updater) => {
      const next = resolve(updater, columnVisibility)
      // Chỉ nhớ cột khác mặc định: cột mới thêm sau này vẫn theo mặc định của nó.
      const changed = columns.flatMap((column) => {
        const visible = next[column.id] ?? !column.hidden
        return visible === !column.hidden ? [] : [[column.id, visible] as const]
      })
      setPrefs({ visibility: Object.fromEntries(changed) })
    },
    onColumnFiltersChange: (updater) => {
      setColumnFilters((previous) => resolve(updater, previous))
      setPageIndex(0)
    },
    onGroupingChange: (updater) => {
      setGrouping((previous) => resolve(updater, previous))
      setPageIndex(0)
      // Nhóm mới thì mở hết để thấy ngay các dòng.
      setExpanded(true)
    },
    onExpandedChange: (updater) => {
      setExpanded((previous) => resolve(updater, previous))
    },
    onPaginationChange: (updater) => {
      const next = resolve(updater, { pageIndex, pageSize: prefs.pageSize })
      setPageIndex(next.pageIndex)
      if (next.pageSize !== prefs.pageSize) setPrefs({ pageSize: next.pageSize })
    },
  })

  const leafColumns = table.getAllLeafColumns()
  const hideable = leafColumns.filter((column) => column.getCanHide())
  const facetColumns = leafColumns.filter((column) => column.getCanFilter())
  const groupable = facetColumns.map((column) => ({
    id: column.id,
    header: byId.get(column.id)?.header ?? '',
  }))
  const filtered = query.trim() !== '' || columnFilters.length > 0
  const clearFilters = () => {
    setQuery('')
    setColumnFilters([])
    setPageIndex(0)
  }

  // Dữ liệu ít đi (tải lại, xoá dòng) mà đang ở trang cuối: lùi về trang cuối mới.
  // Đặt state ngay khi render (không dùng effect) để không vẽ một trang rỗng trước.
  const pageCount = server ? Math.max(1, Math.ceil(server.total / prefs.pageSize)) : table.getPageCount()
  if (complete && pageIndex > 0 && pageIndex > pageCount - 1) setPageIndex(Math.max(0, pageCount - 1))
  // Cùng việc đó khi server phân trang: số trang nằm trên URL nên đổi trong effect.
  const pageBeyondEnd = server !== undefined && !server.stale && server.total > 0 && server.page > pageCount
  const onServerPageChange = server?.onPageChange
  useEffect(() => {
    if (pageBeyondEnd) onServerPageChange?.(pageCount)
  }, [pageBeyondEnd, pageCount, onServerPageChange])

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
  } else if (rows.length === 0 && !pageBeyondEnd) {
    body = <p className="px-4 py-10 text-center text-muted">{emptyText}</p>
  } else if (complete && table.getFilteredRowModel().rows.length === 0) {
    body = (
      <div className="flex flex-col items-center gap-3 px-4 py-10 text-center text-muted">
        <p>{t.table.noMatches}</p>
        <Button variant="outline" onClick={clearFilters}>
          {t.table.clearFilters}
        </Button>
      </div>
    )
  } else {
    body = (
      <DataTableBody
        label={label}
        headers={table.getHeaderGroups()[0]?.headers ?? []}
        rows={table.getRowModel().rows}
        byId={byId}
        density={prefs.density}
      />
    )
  }

  const showPagination = rows !== undefined && (server ? server.total > 0 : complete && rows.length > 0)

  return (
    <section
      aria-labelledby={title ? titleId : undefined}
      className="rounded-lg border border-line bg-surface shadow-xs"
    >
      <div className="flex flex-wrap items-end gap-2 border-b border-line p-3 sm:px-4">
        {title && (
          <h2 id={titleId} className="mr-auto self-center text-base font-semibold">
            {title}
          </h2>
        )}
        {complete && search && (
          <div role="search" className="w-full sm:w-72">
            <TextField
              label={search.label}
              type="search"
              autoComplete="off"
              maxLength={100}
              value={query}
              onChange={(event) => {
                setQuery(event.target.value)
                setPageIndex(0)
              }}
            />
          </div>
        )}
        {facetColumns.map((column) => (
          <FacetFilter
            key={column.id}
            column={column}
            header={byId.get(column.id)?.header ?? ''}
            hierarchical={Boolean(byId.get(column.id)?.facetTree)}
          />
        ))}
        {toolbar}
        {filtered && (
          <Button variant="ghost" onClick={clearFilters}>
            <X aria-hidden className="size-4" />
            {t.table.clearFilters}
          </Button>
        )}
        <div className="ml-auto flex items-end gap-2">
          {groupable.length > 0 && (
            <GroupMenu
              options={groupable}
              value={grouping[0]}
              onChange={(columnId) => {
                table.setGrouping(columnId ? [columnId] : [])
              }}
            />
          )}
          <DensityMenu
            value={prefs.density}
            onChange={(density) => {
              setPrefs({ density })
            }}
          />
          {hideable.length > 0 && (
            <ColumnsMenu columns={hideable} headerOf={(id) => byId.get(id)?.header ?? ''} />
          )}
        </div>
      </div>
      {server && rows && Boolean(error) && (
        <div className="border-b border-line p-4">
          <LoadError error={error} onRetry={() => onRetry?.()} />
        </div>
      )}
      {body}
      {showPagination && (
        <div className="border-t border-line p-3 sm:px-4">
          <DataTablePagination
            pageIndex={server ? server.page - 1 : pageIndex}
            pageCount={pageCount}
            pageSize={prefs.pageSize}
            total={server ? server.total : table.getFilteredRowModel().rows.length}
            groupCount={grouping.length > 0 ? table.getGroupedRowModel().rows.length : null}
            onPageIndexChange={(index) => {
              if (server) server.onPageChange(index + 1)
              else table.setPageIndex(index)
            }}
            onPageSizeChange={(size) => {
              if (!server) {
                table.setPageSize(size)
                return
              }
              setPrefs({ pageSize: size })
              server.onPageChange(1)
            }}
          />
        </div>
      )}
      {footer && (
        <div className="flex flex-wrap items-center gap-3 border-t border-line p-3 sm:px-4">{footer}</div>
      )}
    </section>
  )
}
