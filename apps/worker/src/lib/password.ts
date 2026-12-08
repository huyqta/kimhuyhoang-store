// PBKDF2 qua WebCrypto (ADR 0003). workerd không cho quá 100.000 vòng; số vòng lưu kèm hash
// nên hạ xuống (nếu đo CPU trên staging thấy vượt) không làm hỏng mật khẩu cũ.
const ITERATIONS = 100_000
const SALT_BYTES = 16
const HASH_BITS = 256

const toBase64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes))
const fromBase64 = (value: string) => Uint8Array.from(atob(value), (char) => char.charCodeAt(0))

// Không khớp mật khẩu nào. Dùng khi không có tài khoản để thời gian trả lời như nhau.
const NO_ACCOUNT_HASH = `pbkdf2$${String(ITERATIONS)}$${toBase64(new Uint8Array(SALT_BYTES))}$${toBase64(new Uint8Array(HASH_BITS / 8))}`

async function derive(password: string, salt: Uint8Array<ArrayBuffer>, iterations: number) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, [
    'deriveBits',
  ])
  const params = { name: 'PBKDF2', hash: 'SHA-256', salt, iterations }
  return new Uint8Array(await crypto.subtle.deriveBits(params, key, HASH_BITS))
}

/** Trả về `pbkdf2$<iter>$<salt_b64>$<hash_b64>`. */
export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(SALT_BYTES))
  const hash = await derive(password, salt, ITERATIONS)
  return `pbkdf2$${String(ITERATIONS)}$${toBase64(salt)}$${toBase64(hash)}`
}

// So hết mọi byte để thời gian không phụ thuộc vị trí sai đầu tiên.
const constantTimeEqual = (a: Uint8Array, b: Uint8Array) =>
  a.length === b.length && a.reduce((diff, byte, i) => diff | (byte ^ (b[i] ?? 0)), 0) === 0

export async function verifyPassword(password: string, stored = NO_ACCOUNT_HASH): Promise<boolean> {
  const [scheme, iterations, salt, hash] = stored.split('$')
  if (scheme !== 'pbkdf2' || !iterations || !salt || !hash) return false
  const actual = await derive(password, fromBase64(salt), Number(iterations))
  return constantTimeEqual(actual, fromBase64(hash))
}
