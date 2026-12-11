const toHex = (bytes: Uint8Array) => Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')

/** Mã bí mật ngẫu nhiên (phiên, API token); DB chỉ lưu hash của nó (ADR 0003, R14). */
export const newToken = () => toHex(crypto.getRandomValues(new Uint8Array(32)))

export async function hashToken(token: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token))
  return toHex(new Uint8Array(digest))
}
