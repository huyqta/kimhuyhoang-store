import { describe, expect, it } from 'vitest'
import { CreateStoreInput, UpdateStoreInput } from './stores'
import { UpdateWarehouseInput } from './warehouses'

const valid = {
  code: 'CH02',
  name: 'Cửa hàng 2',
  address: '',
  phone: '',
  receiptFooter: '',
  warehouseName: 'Kho 2',
}

describe('schema cửa hàng và kho', () => {
  it('chuẩn hoá mã thành chữ hoa và cắt khoảng trắng', () => {
    const input = { ...valid, code: ' ch02 ', name: ' Chợ Lớn ', phone: ' 090 ' }

    expect(CreateStoreInput.parse(input)).toMatchObject({ code: 'CH02', name: 'Chợ Lớn', phone: '090' })
  })

  it.each([
    ['mã 1 ký tự', { code: 'A' }],
    ['mã 11 ký tự', { code: 'A'.repeat(11) }],
    ['mã có gạch nối', { code: 'CH-1' }],
    ['mã có dấu', { code: 'CỬA' }],
    ['tên trống', { name: '  ' }],
    ['tên kho trống', { warehouseName: '' }],
    ['số điện thoại quá dài', { phone: '0'.repeat(21) }],
  ])('từ chối %s', (_label, change) => {
    expect(CreateStoreInput.safeParse({ ...valid, ...change }).success).toBe(false)
  })

  it('sửa phải có ít nhất một trường; mã cửa hàng và cửa hàng của kho không sửa được', () => {
    expect(UpdateStoreInput.safeParse({ code: 'CH09' }).success).toBe(false)
    expect(UpdateWarehouseInput.safeParse({ storeId: 'x' }).success).toBe(false)
    expect(UpdateWarehouseInput.parse({ allowNegativeStock: true })).toEqual({ allowNegativeStock: true })
  })
})
