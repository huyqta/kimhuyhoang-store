import { exports } from 'cloudflare:workers'
import { describe, expect, it } from 'vitest'

describe('header bảo mật của API', () => {
  it.each(['/api/v1/health', '/api/v1/khong-ton-tai', '/api/khong-ton-tai'])(
    'có trên response %s',
    async (path) => {
      const response = await exports.default.fetch(`http://localhost${path}`)

      expect(response.headers.get('x-content-type-options')).toBe('nosniff')
      expect(response.headers.get('referrer-policy')).toBe('strict-origin-when-cross-origin')
      expect(response.headers.get('x-frame-options')).toBe('DENY')
      expect(response.headers.get('content-security-policy')).toBe(
        "default-src 'none'; frame-ancestors 'none'",
      )
    },
  )
})
