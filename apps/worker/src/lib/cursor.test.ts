import { ErrorCode } from '@kimhuyhoang/shared'
import { describe, expect, it } from 'vitest'
import { decodeCursor, decodeIdCursor, toPage } from './cursor'

const rows = [
  { id: 'c', createdAt: 3 },
  { id: 'b', createdAt: 2 },
  { id: 'a', createdAt: 1 },
]
const keyOf = (row: (typeof rows)[number]) => ({ time: row.createdAt, id: row.id })

describe('cursor', () => {
  it('còn dòng thừa: cắt đúng limit, nextCursor trỏ vào dòng cuối trang', () => {
    const page = toPage(rows, 2, keyOf)

    expect(page.items).toEqual(rows.slice(0, 2))
    expect(page.nextCursor).toMatch(/^[\w-]+$/)
    expect(decodeCursor(page.nextCursor ?? '')).toEqual({ time: 2, id: 'b' })
  })

  it('khoá chỉ gồm id', () => {
    const page = toPage(rows, 2, (row) => ({ id: row.id }))

    expect(decodeIdCursor(page.nextCursor ?? '')).toBe('b')
    expect(() => decodeIdCursor(btoa('[1]'))).toThrow()
  })

  it('vừa hết: không có nextCursor', () => {
    expect(toPage(rows, 3, keyOf)).toEqual({ items: rows, nextCursor: null })
  })

  it.each(['!!!', btoa('khong phai json'), btoa('{"time":1}'), btoa('[1]'), btoa('["1","a"]')])(
    'cursor hỏng "%s" → VALIDATION_ERROR',
    (cursor) => {
      expect(() => decodeCursor(cursor)).toThrow(
        expect.objectContaining({ code: ErrorCode.ValidationError }) as Error,
      )
    },
  )
})
