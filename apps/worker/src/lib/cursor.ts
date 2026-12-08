import { DomainError, ErrorCode } from '@kimhuyhoang/shared'

/** Vị trí của một dòng trong danh sách sắp theo (thời gian, id). */
export interface CursorKey {
  time: number
  id: string
}

const encodeCursor = ({ time, id }: CursorKey) =>
  btoa(JSON.stringify([time, id]))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replaceAll('=', '')

const invalidCursor = () => new DomainError(ErrorCode.ValidationError, 'Cursor không hợp lệ')

export function decodeCursor(cursor: string): CursorKey {
  let value: unknown
  try {
    value = JSON.parse(atob(cursor.replaceAll('-', '+').replaceAll('_', '/')))
  } catch {
    throw invalidCursor()
  }
  if (!Array.isArray(value)) throw invalidCursor()
  const [time, id] = value as unknown[]
  if (typeof time !== 'number' || typeof id !== 'string') throw invalidCursor()
  return { time, id }
}

/** `rows` được truy vấn với `limit + 1` dòng: dòng thừa cho biết còn trang sau. */
export function toPage<Row>(rows: Row[], limit: number, keyOf: (row: Row) => CursorKey) {
  const items = rows.slice(0, limit)
  const last = rows.length > limit ? items.at(-1) : undefined
  return { items, nextCursor: last ? encodeCursor(keyOf(last)) : null }
}
