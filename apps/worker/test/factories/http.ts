import { exports } from 'cloudflare:workers'
import { PASSWORD } from './users'

const ORIGIN = 'http://localhost'

interface Options {
  cookie?: string
  body?: unknown
  /** Body gửi nguyên (file); nhớ đặt `content-type` trong `headers`. */
  raw?: BodyInit
  headers?: Record<string, string>
}

/** Gọi API qua Worker thật, cùng origin như trình duyệt. */
export const call = (method: string, path: string, { cookie, body, raw, headers }: Options = {}) =>
  exports.default.fetch(`${ORIGIN}/api/v1${path}`, {
    method,
    headers: {
      origin: ORIGIN,
      ...(cookie && { cookie }),
      ...(body !== undefined && { 'content-type': 'application/json' }),
      ...headers,
    },
    ...(body !== undefined && { body: JSON.stringify(body) }),
    ...(raw !== undefined && { body: raw }),
  })

export const loginRequest = (username: string, password = PASSWORD) =>
  call('POST', '/auth/login', { body: { username, password } })

/** Đăng nhập qua API, trả header Cookie cho request sau. */
export async function cookieFor(username: string) {
  const response = await loginRequest(username)
  return response.headers.get('set-cookie')?.split(';')[0] ?? ''
}
