import { describe, expect, it } from 'vitest'
import { hashToken, newToken } from './session-token'

describe('mã phiên', () => {
  it('32 byte ngẫu nhiên dạng hex', () => {
    expect(newToken()).toMatch(/^[0-9a-f]{64}$/)
    expect(newToken()).not.toBe(newToken())
  })

  it('hash là SHA-256 của mã', async () => {
    expect(await hashToken('abc')).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad')
  })
})
