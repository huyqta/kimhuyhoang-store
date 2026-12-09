// UUID v7 (RFC 9562, ADR 0006): 48 bit Unix ms rồi tới phần ngẫu nhiên, nên sắp được theo
// thời gian tạo. `crypto.randomUUID()` chỉ sinh v4.
// Web Crypto có ở cả Workers lẫn trình duyệt; gói này không nạp kiểu của DOM nên khai báo phần cần dùng.
declare const crypto: { getRandomValues: (bytes: Uint8Array) => Uint8Array }

export function newUuid(now: number = Date.now()): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  // 6 byte đầu: thời gian, byte cao trước. `now` quá 32 bit nên không dùng phép dịch bit.
  for (let i = 5, rest = now; i >= 0; i--, rest = Math.floor(rest / 256)) bytes[i] = rest % 256
  const hex = Array.from(bytes, (byte, i) => {
    // Nửa cao byte 6 là phiên bản (7), hai bit cao byte 8 là variant (10).
    const value = i === 6 ? (byte & 0x0f) | 0x70 : i === 8 ? (byte & 0x3f) | 0x80 : byte
    return value.toString(16).padStart(2, '0')
  }).join('')
  return hex.replace(/^(.{8})(.{4})(.{4})(.{4})/, '$1-$2-$3-$4-')
}
