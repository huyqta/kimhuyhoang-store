import { newUuid } from '@kimhuyhoang/shared'
import { exports } from 'cloudflare:workers'
import { createStore, createWarehouse } from './catalog'
import { createUser, PASSWORD } from './users'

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

// Mỗi tài khoản một "địa chỉ" riêng, để các test không dùng chung giới hạn request của /auth/login.
export const loginRequest = (username: string, password = PASSWORD) =>
  call('POST', '/auth/login', {
    body: { username, password },
    headers: { 'cf-connecting-ip': username.trim().toLowerCase() },
  })

/** Đăng nhập qua API, trả header Cookie cho request sau. */
export async function cookieFor(username: string) {
  const response = await loginRequest(username)
  return response.headers.get('set-cookie')?.split(';')[0] ?? ''
}

/** Admin đã đăng nhập và đang làm việc ở một cửa hàng mới có sẵn một kho. */
export async function adminInStore(warehouse: Parameters<typeof createWarehouse>[0] = {}) {
  const storeId = await createStore({ code: `S${newUuid().slice(-8)}` })
  const warehouseId = await createWarehouse({ storeId, ...warehouse })
  const cookie = await cookieFor((await createUser({ role: 'ADMIN' })).username)
  const selected = await call('POST', '/auth/current-store', { cookie, body: { storeId } })
  if (selected.status !== 204) throw new Error(`Chọn cửa hàng thất bại: ${String(selected.status)}`)
  return { storeId, warehouseId, cookie }
}
