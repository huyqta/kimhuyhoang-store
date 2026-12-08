import { describe, expect, it } from 'vitest'
import { hashPassword, verifyPassword } from './password'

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

describe('verifyPassword', () => {
  it('đúng mật khẩu thì khớp, sai thì không', async () => {
    const stored = await hashPassword('mật khẩu đúng')

    expect(await verifyPassword('mật khẩu đúng', stored)).toBe(true)
    expect(await verifyPassword('mật khẩu sai', stored)).toBe(false)
  })

  it('dùng số vòng lưu trong hash, không phải hằng số hiện tại', async () => {
    const salt = crypto.getRandomValues(new Uint8Array(16))
    const hash = await derive('cũ', salt, 1000)
    const encode = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes))

    expect(await verifyPassword('cũ', `pbkdf2$1000$${encode(salt)}$${encode(hash)}`)).toBe(true)
  })

  it('không truyền hash (không có tài khoản) hoặc chuỗi hỏng thì không khớp', async () => {
    expect(await verifyPassword('gì cũng được')).toBe(false)
    expect(await verifyPassword('gì cũng được', 'khong-phai-hash')).toBe(false)
  })
})
