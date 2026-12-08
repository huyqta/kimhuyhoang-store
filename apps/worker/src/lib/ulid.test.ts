import { describe, expect, it } from 'vitest'
import { z } from 'zod'
import { newUlid } from './ulid'

describe('newUlid', () => {
  it('đúng định dạng ULID, phần đầu mã hoá thời gian', () => {
    const id = newUlid(1_469_918_176_385)

    expect(z.ulid().safeParse(id).success).toBe(true)
    expect(id.slice(0, 10)).toBe('01ARYZ6S41')
  })

  it('cùng một thời điểm vẫn ra mã khác nhau, và mã sau sắp xếp sau mã trước', () => {
    expect(newUlid(1000)).not.toBe(newUlid(1000))
    expect(newUlid(1001) > newUlid(1000)).toBe(true)
  })
})
