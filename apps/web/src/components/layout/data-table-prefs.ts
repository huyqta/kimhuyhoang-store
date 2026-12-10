'use client'

import { useCallback, useMemo } from 'react'
import { useStoredString } from '../../lib/use-stored-string'

export const PAGE_SIZES = [20, 50, 100] as const
export type Density = 'compact' | 'comfortable'

export interface TablePrefs {
  /** Chỉ các cột người dùng đã bật/tắt; cột không có ở đây theo mặc định của bảng. */
  visibility: Record<string, boolean>
  pageSize: number
  density: Density
}

const DEFAULTS: TablePrefs = { visibility: {}, pageSize: 50, density: 'comfortable' }

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

/** Đọc tuỳ chọn đã lưu; dữ liệu hỏng hoặc của phiên bản cũ thì bỏ phần hỏng, giữ mặc định. */
function parsePrefs(raw: string): TablePrefs {
  let value: unknown
  try {
    value = JSON.parse(raw)
  } catch {
    return DEFAULTS
  }
  if (!isRecord(value)) return DEFAULTS
  const visibility = isRecord(value.visibility)
    ? Object.fromEntries(
        Object.entries(value.visibility).filter(
          (entry): entry is [string, boolean] => typeof entry[1] === 'boolean',
        ),
      )
    : {}
  const pageSize = PAGE_SIZES.find((size) => size === value.pageSize) ?? DEFAULTS.pageSize
  const density = value.density === 'compact' ? 'compact' : DEFAULTS.density
  return { visibility, pageSize, density }
}

/** Cột ẩn/hiện, cỡ trang và mật độ của một bảng; nhớ theo `key` qua các lần mở ứng dụng. */
export function useTablePrefs(key: string): [TablePrefs, (patch: Partial<TablePrefs>) => void] {
  const [raw, setRaw] = useStoredString(`table:${key}`, '{}')
  const prefs = useMemo(() => parsePrefs(raw), [raw])
  const update = useCallback(
    (patch: Partial<TablePrefs>) => {
      setRaw(JSON.stringify({ ...prefs, ...patch }))
    },
    [prefs, setRaw],
  )
  return [prefs, update]
}
