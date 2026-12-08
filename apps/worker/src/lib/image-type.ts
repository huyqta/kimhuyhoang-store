import type { ProductImageType } from '@kimhuyhoang/shared'

// Byte đầu file: `null` ở vị trí nào thì byte đó tuỳ ý (độ dài file của WebP).
const SIGNATURES: [ProductImageType, (number | null)[]][] = [
  ['image/jpeg', [0xff, 0xd8, 0xff]],
  ['image/png', [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]],
  // "RIFF" ???? "WEBP"
  ['image/webp', [0x52, 0x49, 0x46, 0x46, null, null, null, null, 0x57, 0x45, 0x42, 0x50]],
]

/** Loại ảnh theo nội dung file, không theo lời khai của client; `null` nếu không phải ảnh được nhận. */
export function sniffImageType(bytes: Uint8Array): ProductImageType | null {
  const found = SIGNATURES.find(([, signature]) =>
    signature.every((byte, index) => byte === null || bytes[index] === byte),
  )
  return found ? found[0] : null
}
