import { exports } from 'cloudflare:workers'
import { describe, expect, it } from 'vitest'

describe('đường dẫn API không tồn tại', () => {
  it('trả 404 theo định dạng lỗi chung', async () => {
    const response = await exports.default.fetch('http://localhost/api/v1/khong-ton-tai')

    expect(response.status).toBe(404)
    expect(await response.json()).toEqual({
      error: { code: 'NOT_FOUND', message: 'Không tìm thấy' },
    })
  })
})
