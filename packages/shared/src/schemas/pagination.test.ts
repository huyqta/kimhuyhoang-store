import { describe, expect, it } from 'vitest'
import { DateRangeQuery, PageQuery } from './pagination'

describe('PageQuery', () => {
  it('mặc định 50 dòng, chưa có cursor', () => {
    expect(PageQuery.parse({})).toEqual({ limit: 50 })
  })

  it('đọc limit dạng chuỗi từ query, tối đa 200', () => {
    expect(PageQuery.parse({ limit: '200' }).limit).toBe(200)
  })

  it.each(['0', '-1', '201', '1.5', 'abc', ''])('từ chối limit "%s"', (limit) => {
    expect(PageQuery.safeParse({ limit }).success).toBe(false)
  })

  it('từ chối cursor quá dài', () => {
    expect(PageQuery.safeParse({ cursor: 'a'.repeat(257) }).success).toBe(false)
  })
})

describe('DateRangeQuery', () => {
  it.each([{}, { from: '2026-12-01' }, { to: '2026-12-31' }, { from: '2026-12-01', to: '2026-12-01' }])(
    'nhận %o',
    (query) => {
      expect(DateRangeQuery.parse(query)).toEqual(query)
    },
  )

  it.each([{ from: '2026-12-02', to: '2026-12-01' }, { from: '2026-02-30' }, { to: '01/12/2026' }])(
    'từ chối %o',
    (query) => {
      expect(DateRangeQuery.safeParse(query).success).toBe(false)
    },
  )
})
