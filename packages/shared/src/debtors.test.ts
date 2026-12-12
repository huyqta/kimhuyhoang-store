import { describe, expect, it } from 'vitest'
import { debtAge, debtAgeStarts, debtorView, matchesDebtor, zaloChatUrl } from './debtors'
import type { Debtor } from './schemas/debt'

const NOW = Date.parse('2026-12-11T08:00:00+07:00')
const on = (date: string, time = '12:00') => Date.parse(`${date}T${time}:00+07:00`)

describe('tuổi nợ', () => {
  it.each([
    ['2026-12-11', 'UP_TO_30'],
    ['2026-11-11', 'UP_TO_30'],
    ['2026-11-10', 'FROM_31_TO_60'],
    ['2026-10-12', 'FROM_31_TO_60'],
    ['2026-10-11', 'OVER_60'],
  ])('F8: bán ngày %s thuộc nhóm %s', (date, expected) => {
    expect(debtAge(on(date), NOW)).toBe(expected)
  })

  it('F8: đếm theo ngày Việt Nam, không theo số giờ đã trôi qua', () => {
    expect(debtAge(on('2026-11-10', '23:59'), NOW)).toBe('FROM_31_TO_60')
    expect(debtAge(on('2026-11-11', '00:00'), NOW)).toBe('UP_TO_30')
  })

  it('F8: mốc thời gian của từng nhóm khớp với cách xếp tuổi từng hoá đơn', () => {
    const starts = debtAgeStarts(NOW)

    expect(starts).toEqual({
      UP_TO_30: on('2026-11-11', '00:00'),
      FROM_31_TO_60: on('2026-10-12', '00:00'),
    })
    expect(debtAge(starts.UP_TO_30, NOW)).toBe('UP_TO_30')
    expect(debtAge(starts.UP_TO_30 - 1, NOW)).toBe('FROM_31_TO_60')
    expect(debtAge(starts.FROM_31_TO_60, NOW)).toBe('FROM_31_TO_60')
    expect(debtAge(starts.FROM_31_TO_60 - 1, NOW)).toBe('OVER_60')
  })
})

const debtor: Debtor = {
  id: 'c1',
  code: 'KH000001',
  name: 'Chị Lan',
  phone: '0900000001',
  address: '',
  groupName: '',
  debtLimit: 0,
  debtBalance: 900_000,
  note: '',
  openByStore: [
    { storeId: 'a', storeName: 'A', remaining: 200_000, oldestSoldAt: on('2026-12-01') },
    { storeId: 'b', storeName: 'B', remaining: 500_000, oldestSoldAt: on('2026-09-01') },
  ],
}

describe('khách nợ theo cửa hàng', () => {
  it('R11: không lọc cửa hàng thì lấy tổng dư nợ và hoá đơn cũ nhất toàn chuỗi', () => {
    expect(debtorView(debtor)).toEqual({ amount: 900_000, oldestSoldAt: on('2026-09-01') })
  })

  it('F8: lọc cửa hàng thì số tiền và tuổi nợ tính theo hoá đơn ở cửa hàng đó', () => {
    expect(debtorView(debtor, 'a')).toEqual({ amount: 200_000, oldestSoldAt: on('2026-12-01') })
  })

  it('không còn hoá đơn nợ ở cửa hàng đó thì không thuộc danh sách', () => {
    expect(debtorView(debtor, 'c')).toBeNull()
  })

  it('nợ không gắn hoá đơn nào thì không có tuổi nợ', () => {
    expect(debtorView({ ...debtor, openByStore: [] })).toEqual({ amount: 900_000, oldestSoldAt: null })
  })
})

describe('bộ lọc khách nợ', () => {
  it.each([
    [{}, true],
    [{ storeId: 'a' }, true],
    [{ storeId: 'c' }, false],
    [{ minAmount: 900_000, maxAmount: 900_000 }, true],
    [{ minAmount: 900_001 }, false],
    [{ maxAmount: 899_999 }, false],
    [{ storeId: 'a', maxAmount: 200_000 }, true],
    [{ storeId: 'a', minAmount: 200_001 }, false],
    [{ age: 'OVER_60' }, true],
    [{ age: 'UP_TO_30' }, false],
    [{ storeId: 'a', age: 'UP_TO_30' }, true],
  ] as const)('F8: lọc %o → %s', (filter, expected) => {
    expect(matchesDebtor(debtor, filter, NOW)).toBe(expected)
  })

  it('lọc theo tuổi nợ bỏ khách không có hoá đơn nợ', () => {
    expect(matchesDebtor({ ...debtor, openByStore: [] }, { age: 'UP_TO_30' }, NOW)).toBe(false)
  })
})

describe('khung chat Zalo', () => {
  it('F8: mở theo số điện thoại đã lưu', () => {
    expect(zaloChatUrl('0905123456')).toBe('https://zalo.me/0905123456')
  })

  it('F8: khách không có số điện thoại thì không có khung chat', () => {
    expect(zaloChatUrl('')).toBeNull()
  })
})
