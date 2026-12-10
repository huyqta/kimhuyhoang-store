import { describe, expect, it } from 'vitest'
import { CreateCustomerInput, UpdateCustomerInput } from './customers'

const input = { name: 'Chị Lan', phone: '', address: '', groupName: '', note: '' }

describe('khách hàng', () => {
  it.each([
    ['0912 345 678', '0912345678'],
    ['0912.345.678', '0912345678'],
    ['+84 912-345-678', '0912345678'],
    ['  ', ''],
  ])('số điện thoại "%s" được chuẩn hoá thành "%s"', (typed, stored) => {
    expect(CreateCustomerInput.parse({ ...input, phone: typed }).phone).toBe(stored)
  })

  it.each(['abc', '12345', '0912345678901234', '09123+45678'])('số điện thoại "%s" bị từ chối', (phone) => {
    expect(CreateCustomerInput.safeParse({ ...input, phone }).success).toBe(false)
  })

  it.each([-1, 1.5, 1_000_000_001])('R9: hạn mức nợ %s bị từ chối', (debtLimit) => {
    expect(CreateCustomerInput.safeParse({ ...input, debtLimit }).success).toBe(false)
  })

  it('R11: sửa khách không nhận dư nợ', () => {
    expect(UpdateCustomerInput.parse({ name: 'Anh Ba', debtBalance: 0 })).toEqual({ name: 'Anh Ba' })
  })

  it('sửa mà không có trường nào thì bị từ chối', () => {
    expect(UpdateCustomerInput.safeParse({}).success).toBe(false)
  })
})
