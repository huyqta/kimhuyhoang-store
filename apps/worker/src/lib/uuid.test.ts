import { describe, expect, it } from 'vitest'
import { z } from 'zod'
import { newUuid } from './uuid'

describe('newUuid', () => {
  it('đúng định dạng UUID v7, phần đầu là thời gian (ví dụ trong RFC 9562)', () => {
    const id = newUuid(1_645_557_742_000)

    expect(z.uuidv7().safeParse(id).success).toBe(true)
    expect(id).toMatch(/^017f22e2-79b0-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)
  })

  it('cùng một thời điểm vẫn ra mã khác nhau, và mã sau sắp xếp sau mã trước', () => {
    expect(newUuid(1000)).not.toBe(newUuid(1000))
    expect(newUuid(1001) > newUuid(1000)).toBe(true)
  })
})
