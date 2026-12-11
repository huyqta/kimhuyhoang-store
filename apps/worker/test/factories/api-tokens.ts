import { type ApiScope, CreatedApiToken } from '@kimhuyhoang/shared'
import { call } from './http'

interface NewToken {
  storeId: string
  scopes: readonly ApiScope[]
}

/** Admin tạo token qua API như trên màn hình Cài đặt. */
export async function createToken(cookie: string, { storeId, scopes }: NewToken) {
  const response = await call('POST', '/api-tokens', {
    cookie,
    body: { name: 'Bot thử', storeId, scopes, expiresInDays: null },
  })
  if (response.status !== 201) throw new Error(`Tạo token thất bại: ${String(response.status)}`)
  return CreatedApiToken.parse(await response.json())
}

/** Header của bot: không cookie, không Origin. */
export const bearer = (token: string) => ({ authorization: `Bearer ${token}`, origin: '' })
