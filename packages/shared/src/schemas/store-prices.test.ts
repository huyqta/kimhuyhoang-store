import { describe, expect, it } from 'vitest'
import { UpdateStorePricesInput } from './store-prices'

const accepts = (prices: unknown) => UpdateStorePricesInput.safeParse({ prices }).success
const price = (salePrice: unknown, storeId = 'a') => ({ storeId, salePrice })
const stores = (count: number) => Array.from({ length: count }, (_, index) => price(1, String(index)))

describe('giá bán theo cửa hàng', () => {
  it.each([0, 1_000_000_000, null])('R9: nhận giá %s', (salePrice) => {
    expect(accepts([price(salePrice)])).toBe(true)
  })

  it.each([-1, 1.5, 1_000_000_001, '5000', undefined])('R9: từ chối giá %s', (salePrice) => {
    expect(accepts([price(salePrice)])).toBe(false)
  })

  it('nhận 1 đến 200 cửa hàng, mỗi cửa hàng một lần', () => {
    expect(accepts(stores(200))).toBe(true)
    expect(accepts(stores(201))).toBe(false)
    expect(accepts([])).toBe(false)
    expect(accepts([price(1), price(2)])).toBe(false)
  })
})
