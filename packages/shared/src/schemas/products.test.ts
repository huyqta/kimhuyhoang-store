import { describe, expect, it } from 'vitest'
import { CreateProductInput, Product, ProductQuery, UpdateProductInput, ProductProfile } from './products'

const input = {
  code: '',
  barcode: ' 893 ',
  name: '  Cà   phê ',
  categoryId: null,
  unit: ' gói ',
  salePrice: 25_000,
  costPrice: 18_000,
  minStock: 5000,
  note: '',
}

describe('schema hàng hoá', () => {
  it('chuẩn hoá chữ và viết hoa mã; mã rỗng được giữ để tự sinh', () => {
    expect(CreateProductInput.parse(input)).toMatchObject({
      code: '',
      barcode: '893',
      name: 'Cà phê',
      unit: 'gói',
    })
    expect(CreateProductInput.parse({ ...input, code: ' sp-a.1 ' }).code).toBe('SP-A.1')
  })

  it.each([
    ['mã có khoảng trắng', { code: 'A B' }],
    ['mã có dấu', { code: 'BÚT' }],
    ['mã dạng SP + chữ số dành cho hệ thống', { code: 'sp000500' }],
    ['tên rỗng', { name: '  ' }],
    ['R9: giá lẻ', { salePrice: 1.5 }],
    ['R9: giá vốn âm', { costPrice: -1 }],
    ['R9: tồn tối thiểu lẻ', { minStock: 0.5 }],
  ])('từ chối %s', (_label, change) => {
    expect(CreateProductInput.safeParse({ ...input, ...change }).success).toBe(false)
  })

  it('R6: sửa hàng không nhận giá vốn; không có gì để sửa thì từ chối', () => {
    expect(UpdateProductInput.parse({ unit: 'hộp', costPrice: 1 })).toEqual({ unit: 'hộp' })
    expect(UpdateProductInput.safeParse({ costPrice: 1 }).success).toBe(false)
    // Mã chỉ tự sinh lúc tạo.
    expect(UpdateProductInput.safeParse({ code: '' }).success).toBe(false)
  })

  it('R12: response giữ giá vốn của Admin, bản nhân viên không có', () => {
    const forUser = {
      ...input,
      id: '1',
      code: 'SP1',
      isActive: true,
      imageKey: '',
      storeSalePrice: 0,
      costPrice: undefined,
    }
    expect(Product.parse(forUser)).not.toHaveProperty('costPrice', expect.any(Number))
    expect(Product.parse({ ...forUser, costPrice: 5 })).toHaveProperty('costPrice', 5)
  })

  it('mặc định chỉ lấy hàng đang kinh doanh', () => {
    expect(ProductQuery.parse({})).toEqual({ limit: 50, status: 'active' })
  })
})

it.each(['SP000001', 'SP1000000000'])('form sửa gửi lại được mã đang có %s', (code) => {
  expect(ProductProfile.shape.code.parse(code)).toBe(code)
})
