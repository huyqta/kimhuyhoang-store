import { describe, expect, it } from 'vitest'
import { hashPassword } from './password'

const decode = (value: string) => Uint8Array.from(atob(value), (char) => char.charCodeAt(0))

async function derive(password: string, salt: Uint8Array, iterations: number) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, [
    'deriveBits',
  ])
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, key, 256)
  return new Uint8Array(bits)
}

describe('hashPassword', () => {
  it('lưu dạng pbkdf2$<iter>$<salt>$<hash> với salt 16 byte, dựng lại được hash', async () => {
    const stored = await hashPassword('mật khẩu thử')

    const [scheme, iterations = '', salt = '', hash = ''] = stored.split('$')

    expect(scheme).toBe('pbkdf2')
    expect(decode(salt)).toHaveLength(16)
    expect(decode(hash)).toEqual(await derive('mật khẩu thử', decode(salt), Number(iterations)))
  })

  it('mỗi lần một salt khác', async () => {
    expect(await hashPassword('giống nhau')).not.toBe(await hashPassword('giống nhau'))
  })
})
