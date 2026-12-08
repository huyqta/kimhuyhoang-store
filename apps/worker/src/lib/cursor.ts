import { DomainError, ErrorCode } from '@kimhuyhoang/shared'

/** Vị trí của một dòng trong danh sách sắp theo (thời gian, id). */
export interface CursorKey {
  time: number
  id: string
}

type IdKey = Pick<CursorKey, 'id'>

const encodeCursor = (key: CursorKey | IdKey) =>
  btoa(JSON.stringify('time' in key ? [key.time, key.id] : [key.id]))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replaceAll('=', '')

const invalidCursor = () => new DomainError(ErrorCode.ValidationError, 'Cursor không hợp lệ')

function decodeParts(cursor: string): unknown[] {
  let value: unknown
  try {
    value = JSON.parse(atob(cursor.replaceAll('-', '+').replaceAll('_', '/')))
  } catch {
    throw invalidCursor()
  }
  if (!Array.isArray(value)) throw invalidCursor()
  return value as unknown[]
}

export function decodeCursor(cursor: string): CursorKey {
  const [time, id] = decodeParts(cursor)
  if (typeof time !== 'number' || typeof id !== 'string') throw invalidCursor()
  return { time, id }
}

/** Cho danh sách sắp theo id (UUID v7 đã theo thứ tự thời gian). */
export function decodeIdCursor(cursor: string): string {
  const [id] = decodeParts(cursor)
  if (typeof id !== 'string') throw invalidCursor()
  return id
}

/** `rows` được truy vấn với `limit + 1` dòng: dòng thừa cho biết còn trang sau. */
export function toPage<Row>(rows: Row[], limit: number, keyOf: (row: Row) => CursorKey | IdKey) {
  const items = rows.slice(0, limit)
  const last = rows.length > limit ? items.at(-1) : undefined
  return { items, nextCursor: last ? encodeCursor(keyOf(last)) : null }
}
