import { describe, expect, it } from 'vitest'
import { ImportDocQuery } from './import-docs'
import { DateRangeQuery, DocListQuery, PageQuery } from './pagination'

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

describe('DocListQuery (ADR 0008)', () => {
  it('mặc định trang 1, 50 dòng, mới nhất trước', () => {
    expect(DocListQuery.parse({})).toEqual({ page: 1, pageSize: 50, sort: 'createdAt', order: 'desc' })
  })

  it('nhận số dạng chuỗi từ URL', () => {
    expect(DocListQuery.parse({ page: '3', pageSize: '100' })).toMatchObject({ page: 3, pageSize: 100 })
  })

  it.each([
    { pageSize: 101 },
    { pageSize: 0 },
    { page: 0 },
    { page: 10_001 },
    { sort: 'costPrice' },
    { order: 'random' },
  ])('từ chối %o', (query) => {
    expect(DocListQuery.safeParse(query).success).toBe(false)
  })

  it('query của từng loại phiếu vẫn chặn from sau to', () => {
    expect(ImportDocQuery.safeParse({ from: '2026-12-02', to: '2026-12-01' }).success).toBe(false)
  })
})
