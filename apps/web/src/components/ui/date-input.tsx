'use client'

import { useState } from 'react'
import { TextField } from './text-field'

const EARLIEST_DATE = '2000-01-01'

/**
 * Ô ngày giữ giá trị đang gõ: khi gõ năm, trình duyệt phát ra cả năm 0002, 0020, 0202. Chỉ báo lên khi
 * đã thành một ngày thật hoặc bị xoá trống.
 */
export function DateInput({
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
