import { describe, expect, it } from 'vitest'
import { JPEG, PNG, WEBP } from '../../test/factories/images'
import { sniffImageType } from './image-type'

describe('sniffImageType', () => {
  it.each([
    ['image/jpeg', JPEG],
    ['image/png', PNG],
    ['image/webp', WEBP],
  ])('nhận ra %s', (type, bytes) => {
    expect(sniffImageType(bytes)).toBe(type)
  })

  it.each([
    ['rỗng', new Uint8Array()],
    ['SVG', new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"/>')],
    ['GIF', new TextEncoder().encode('GIF89a')],
    ['RIFF không phải WebP', new TextEncoder().encode('RIFF\0\0\0\0WAVEfmt ')],
  ])('%s: không nhận', (_label, bytes) => {
    expect(sniffImageType(bytes)).toBeNull()
  })
})
