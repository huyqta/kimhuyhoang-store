import type { Context } from 'hono'

/** Cách xác thực khai trong tài liệu OpenAPI. */
export const API_TOKEN_SECURITY_SCHEME = {
  id: 'apiToken',
  definition: { type: 'http', scheme: 'bearer' },
} as const

/**
 * Token trong `Authorization: Bearer <token>`; `undefined` khi request không dùng cách này.
 * `Bearer` không kèm token trả chuỗi rỗng (bị từ chối), không rơi về cookie.
 */
export function readBearerToken(c: Context): string | undefined {
  const [scheme, ...rest] = (c.req.header('authorization') ?? '').trim().split(/\s+/)
  return scheme?.toLowerCase() === 'bearer' ? rest.join(' ') : undefined
}
