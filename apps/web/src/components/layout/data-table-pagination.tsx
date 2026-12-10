'use client'

import { formatCount } from '@kimhuyhoang/shared'
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from 'lucide-react'
import { t } from '../../i18n/vi'
import { cn } from '../ui/cn'
import { IconButton } from '../ui/icon-button'
import { PAGE_SIZES } from './data-table-prefs'

// Đủ ít để hiện hết số trang; nhiều hơn thì rút gọn bằng dấu "…".
const MAX_PLAIN_PAGES = 7

/** Trang đầu, cuối và hai trang quanh trang đang xem; `null` là chỗ rút gọn. */
function pageWindow(current: number, count: number): (number | null)[] {
  if (count <= MAX_PLAIN_PAGES) return Array.from({ length: count }, (_, index) => index)
  const from = Math.max(1, Math.min(current - 1, count - 4))
  const to = Math.min(count - 2, Math.max(current + 1, 3))
  const middle = Array.from({ length: to - from + 1 }, (_, index) => from + index)
  return [0, ...(from > 1 ? [null] : []), ...middle, ...(to < count - 2 ? [null] : []), count - 1]
}

interface PaginationProps {
  pageIndex: number
  pageCount: number
  pageSize: number
  /** Số dòng sau khi tìm và lọc. */
  total: number
  /** Đang nhóm: không có "dòng x–y" vì mỗi trang lẫn dòng nhóm và dòng con. */
  groupCount: number | null
  onPageIndexChange: (pageIndex: number) => void
  onPageSizeChange: (pageSize: number) => void
}

export function DataTablePagination({
  pageIndex,
  pageCount,
  pageSize,
  total,
  groupCount,
  onPageIndexChange,
  onPageSizeChange,
}: Readonly<PaginationProps>) {
  const from = total === 0 ? 0 : pageIndex * pageSize + 1
  const to = Math.min(total, (pageIndex + 1) * pageSize)
  const summary =
    groupCount === null
      ? t.table.range(formatCount(from), formatCount(to), formatCount(total))
      : t.table.groupSummary(formatCount(total), formatCount(groupCount))
  const last = Math.max(0, pageCount - 1)

  return (
    <div className="flex w-full flex-wrap items-center justify-between gap-3">
      <p className="text-sm text-muted tabular-nums" aria-live="polite">
        {summary}
      </p>
      <div className="flex flex-wrap items-center gap-3">
        <label className="flex items-center gap-2 text-sm text-muted">
          {t.table.pageSize}
          <select
            value={pageSize}
            onChange={(event) => {
              onPageSizeChange(Number(event.target.value))
            }}
            className="h-8 rounded-md border border-line-strong bg-surface px-2 text-sm text-ink focus-visible:outline-2 focus-visible:outline-brand touch:h-11"
          >
            {PAGE_SIZES.map((size) => (
              <option key={size} value={size}>
                {size}
              </option>
            ))}
          </select>
        </label>
        {pageCount > 1 && (
          <nav aria-label={t.table.pagination} className="flex items-center gap-0.5">
            <IconButton
              icon={ChevronsLeft}
              aria-label={t.table.firstPage}
              disabled={pageIndex === 0}
              onClick={() => {
                onPageIndexChange(0)
              }}
            />
            <IconButton
              icon={ChevronLeft}
              aria-label={t.table.previousPage}
              disabled={pageIndex === 0}
              onClick={() => {
                onPageIndexChange(pageIndex - 1)
              }}
            />
            {pageWindow(pageIndex, pageCount).map((page, index) =>
              page === null ? (
                <span key={`gap-${String(index)}`} aria-hidden className="px-1 text-subtle">
                  …
                </span>
              ) : (
                <button
                  key={page}
                  type="button"
                  aria-label={t.table.page(formatCount(page + 1))}
                  aria-current={page === pageIndex ? 'page' : undefined}
                  onClick={() => {
                    onPageIndexChange(page)
                  }}
                  className={cn(
                    'h-8 min-w-8 rounded-md px-2 text-sm tabular-nums hover:bg-fill focus-visible:outline-2 focus-visible:outline-brand touch:h-11 touch:min-w-11',
                    page === pageIndex && 'bg-brand font-semibold text-on-brand hover:bg-brand',
                  )}
                >
                  {formatCount(page + 1)}
                </button>
              ),
            )}
            <IconButton
              icon={ChevronRight}
              aria-label={t.table.nextPage}
              disabled={pageIndex >= last}
              onClick={() => {
                onPageIndexChange(pageIndex + 1)
              }}
            />
            <IconButton
              icon={ChevronsRight}
              aria-label={t.table.lastPage}
              disabled={pageIndex >= last}
              onClick={() => {
                onPageIndexChange(last)
              }}
            />
          </nav>
        )}
      </div>
    </div>
  )
}
