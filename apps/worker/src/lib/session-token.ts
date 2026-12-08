const toHex = (bytes: Uint8Array) => Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')

/** Mã đặt trong cookie; DB chỉ lưu hash của nó (ADR 0003). */
export const newSessionToken = () => toHex(crypto.getRandomValues(new Uint8Array(32)))

export async function hashSessionToken(token: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token))
  return toHex(new Uint8Array(digest))
}
