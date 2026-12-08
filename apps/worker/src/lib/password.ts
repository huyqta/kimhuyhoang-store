// PBKDF2 qua WebCrypto (ADR 0003). workerd không cho quá 100.000 vòng; số vòng lưu kèm hash
// nên hạ xuống sau khi đo CPU (#9) không làm hỏng mật khẩu cũ.
const ITERATIONS = 100_000
const SALT_BYTES = 16
const HASH_BITS = 256

const toBase64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes))

/** Trả về `pbkdf2$<iter>$<salt_b64>$<hash_b64>`. */
export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(SALT_BYTES))
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, [
    'deriveBits',
  ])
  const hash = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations: ITERATIONS },
    key,
    HASH_BITS,
  )
  return `pbkdf2$${String(ITERATIONS)}$${toBase64(salt)}$${toBase64(new Uint8Array(hash))}`
}
