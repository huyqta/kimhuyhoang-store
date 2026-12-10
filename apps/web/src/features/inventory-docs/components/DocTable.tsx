'use client'

import { type ReactNode, useState } from 'react'
import { DataTable, type DataColumn } from '../../../components/layout/data-table'
import { Button } from '../../../components/ui/button'
import { TextField } from '../../../components/ui/text-field'
import { t } from '../../../i18n/vi'
import type { DocList } from '../use-doc-list'

const EARLIEST_DATE = '2000-01-01'

/**
 * Ô ngày giữ giá trị đang gõ: khi gõ năm, trình duyệt phát ra cả năm 0002, 0020, 0202. Chỉ báo lên khi
 * đã thành một ngày thật hoặc bị xoá trống.
 */
function DateInput({
  label,
  value,
  onCommit,
}: Readonly<{ label: string; value: string; onCommit: (value: string) => void }>) {
  const [draft, setDraft] = useState(value)
  const [committed, setCommitted] = useState(value)
  if (value !== committed) {
    setCommitted(value)
    setDraft(value)
  }
  return (
    <TextField
      type="date"
      label={label}
      value={draft}
      onChange={(event) => {
        const next = event.target.value
        setDraft(next)
        if (next === '' || next >= EARLIEST_DATE) onCommit(next)
      }}
    />
  )
}

function DateRangeFilter({ list }: Readonly<{ list: DocList<string> }>) {
  return (
    <>
      <DateInput
        label={t.docTable.from}
        value={list.range.from ?? ''}
        onCommit={(value) => {
          list.setDate('from', value)
        }}
      />
      <DateInput
        label={t.docTable.to}
        value={list.range.to ?? ''}
        onCommit={(value) => {
          list.setDate('to', value)
        }}
      />
      <Button variant="ghost" onClick={list.allTime ? list.showThisMonth : list.showAllTime}>
        {list.allTime ? t.docTable.thisMonth : t.docTable.allTime}
      </Button>
    </>
  )
}

interface DocTableProps<Row> {
  list: DocList<string>
  query: {
    data: { items: Row[]; total: number } | undefined
    error: unknown
    refetch: () => unknown
    isPlaceholderData: boolean
  }
  /** Tiêu đề thẻ khi một trang có nhiều bảng. */
  title?: string
  label: string
  columns: DataColumn<Row>[]
  emptyText: string
  /** Chữ khi bộ lọc không khớp dòng nào, nếu danh sách không phải phiếu kho. */
  filteredEmptyText?: string
  /** Bộ lọc riêng của loại phiếu và nút thao tác, đặt sau khoảng ngày. */
  toolbar?: ReactNode
  /** Đang lọc thêm ngoài khoảng ngày. */
  filtered?: boolean
}

/** Bảng chứng từ phân trang ở server: khoảng ngày, trang và sắp xếp lấy từ `useListState`. */
export function DocTable<Row extends { id: string }>({
  list,
  query,
  title,
  label,
  columns,
  emptyText,
  filteredEmptyText = t.docTable.emptyFiltered,
  toolbar,
  filtered = false,
}: Readonly<DocTableProps<Row>>) {
  return (
    <DataTable
      storageKey={list.storageKey}
      {...(title && { title })}
      label={label}
      columns={columns}
      rows={query.data?.items}
      getRowId={(doc) => doc.id}
      error={query.error}
      onRetry={() => void query.refetch()}
      emptyText={list.allTime && !filtered ? emptyText : filteredEmptyText}
      server={list.paging(query.data?.total ?? 0, query.isPlaceholderData)}
      toolbar={
        <>
          <DateRangeFilter list={list} />
          {toolbar}
        </>
      }
    />
  )
}
