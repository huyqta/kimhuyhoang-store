// ULID (spec 04): 10 ký tự thời gian + 16 ký tự ngẫu nhiên, bảng chữ Crockford base32.
const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'

const char = (value: number) => ALPHABET.charAt(value % 32)

export function newUlid(now: number = Date.now()): string {
  let time = ''
  for (let rest = now; time.length < 10; rest = Math.floor(rest / 32)) time = char(rest) + time
  // 256 chia hết cho 32 nên lấy dư không lệch phân phối.
  return time + Array.from(crypto.getRandomValues(new Uint8Array(16)), char).join('')
}
