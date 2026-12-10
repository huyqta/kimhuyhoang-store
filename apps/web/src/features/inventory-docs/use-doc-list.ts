'use client'

import { DateRangeQuery, DocSort, vnMonthRange } from '@kimhuyhoang/shared'
import { useSearchParams } from 'next/navigation'
import { useState } from 'react'
import { useTablePrefs } from '../../components/layout/data-table-prefs'
import type { ServerPaging } from '../../components/layout/data-table-types'

interface DateRange {
  from?: string
  to?: string
}

/** Tham số API chung của các danh sách chứng từ. */
export interface ListParams<Sort extends string> extends DateRange {
  page: number
  pageSize: number
  sort: Sort
  order: 'asc' | 'desc'
}

export type DocListParams = ListParams<DocSort>

const PAGE_MAX = 10_000
/** Khoảng ngày trên URL; ngày không có thật hoặc `from` sau `to` thì bỏ, để API không trả 400. */
function rangeOf(from: string | null, to: string | null): DateRange {
  const range = { ...(from && { from }), ...(to && { to }) }
  return DateRangeQuery.safeParse(range).success ? range : {}
}

interface ListOptions<Sort extends string> {
  /** Cột server sắp được. */
  sorts: readonly Sort[]
  defaultSort: Sort
  /** Tách tham số URL khi một trang có nhiều danh sách. */
  prefix?: string
}

/**
 * Trang, khoảng ngày, bộ lọc và cách sắp xếp của một danh sách chứng từ, giữ trên URL để tải lại hay gửi
 * link vẫn y nguyên. Không ghi ngày thì là tháng này; `range=all` là mọi thời gian.
 */
export function useListState<Sort extends string>(
  storageKey: string,
  { sorts, defaultSort, prefix = '' }: ListOptions<Sort>,
) {
  const params = useSearchParams()
  const [{ pageSize }] = useTablePrefs(storageKey)
  const [thisMonth] = useState(() => vnMonthRange(Date.now()))

  const read = (name: string) => params.get(prefix + name)
  const allTime = read('range') === 'all'
  const picked = rangeOf(read('from'), read('to'))
  const isDefaultRange = !allTime && !picked.from && !picked.to
  let range: DateRange = picked
  if (allTime) range = {}
  else if (isDefaultRange) range = thisMonth

  const page = Math.min(PAGE_MAX, Math.max(1, Math.trunc(Number(read('page'))) || 1))
  const sort = sorts.find((column) => column === read('sort')) ?? defaultSort
  const order = read('order') === 'asc' ? 'asc' : 'desc'

  const write = (patch: Record<string, string | undefined>) => {
    const next = new URLSearchParams(window.location.search)
    for (const [name, value] of Object.entries(patch)) {
      if (value) next.set(prefix + name, value)
      else next.delete(prefix + name)
    }
    const search = next.toString()
    // Đổi URL ngay, không qua `router.replace`: router chờ tải payload, trong lúc đó bảng thấy trang cũ
    // với cỡ trang mới và tự lùi trang, đè mất lệnh về trang 1. Next đồng bộ `useSearchParams` theo đây.
    window.history.replaceState(null, '', search ? `?${search}` : window.location.pathname)
  }
  /** Đổi bộ lọc hay cách sắp xếp thì về trang 1. */
  const setFilter = (patch: Record<string, string | undefined>) => {
    write({ ...patch, page: undefined })
  }

  const paging = (total: number, stale: boolean): ServerPaging => ({
    page,
    total,
    stale,
    sort: { id: sort, desc: order === 'desc' },
    sortable: sorts,
    onPageChange: (next) => {
      write({ page: next > 1 ? String(next) : undefined })
    },
    onSortChange: (next) => {
      setFilter({ sort: next.id, order: next.desc ? 'desc' : 'asc' })
    },
  })

  return {
    storageKey,
    params: { page, pageSize, sort, order, ...range } satisfies ListParams<Sort>,
    range,
    allTime,
    isDefaultRange,
    paging,
    filter: (name: string) => read(name) ?? undefined,
    setFilter,
    /** Đổi một đầu khoảng ngày; đầu kia bị kéo theo nếu thành ra ngược. Xoá cả hai là mọi thời gian. */
    setDate: (end: 'from' | 'to', value: string) => {
      const next = { ...range, [end]: value || undefined }
      if (next.from && next.to && next.from > next.to) next[end === 'from' ? 'to' : 'from'] = value
      setFilter({ from: next.from, to: next.to, range: next.from || next.to ? undefined : 'all' })
    },
    showAllTime: () => {
      setFilter({ from: undefined, to: undefined, range: 'all' })
    },
    showThisMonth: () => {
      setFilter({ from: undefined, to: undefined, range: undefined })
    },
  }
}

export type DocList<Sort extends string = DocSort> = ReturnType<typeof useListState<Sort>>

/** `useListState` cho danh sách phiếu kho. */
export const useDocList = (storageKey: string, prefix = '') =>
  useListState<DocSort>(storageKey, { sorts: DocSort.options, defaultSort: 'createdAt', prefix })
