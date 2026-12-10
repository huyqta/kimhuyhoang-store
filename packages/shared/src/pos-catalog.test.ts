import { describe, expect, it } from 'vitest'
import { enterChoice, findByCode, mergeCatalog, searchCatalog } from './pos-catalog'
import type { PosCatalog, PosProduct } from './schemas/pos'
import { normalizeVietnamese } from './text'

const product = (id: string, name: string, values: Partial<PosProduct> = {}): PosProduct => ({
  id,
  code: id.toUpperCase(),
  barcode: '',
  name,
  nameUnaccent: normalizeVietnamese(name),
  unit: 'cái',
  price: 1000,
  stock: 0,
  isActive: true,
  ...values,
})

const items = [
  product('sp1', 'Bút bi xanh', { barcode: '8934567000011' }),
  product('sp2', 'Cà phê sữa'),
  product('sp3', 'Cà phê đen (hộp)'),
  product('sp10', 'Vở 96 trang'),
]
const ids = (found: PosProduct[]) => found.map((item) => item.id)

describe('searchCatalog', () => {
  it.each([
    ['gõ không dấu', 'ca phe', ['sp2', 'sp3']],
    ['gõ có dấu', 'Cà Phê', ['sp2', 'sp3']],
    ['đủ mọi từ, thứ tự bất kỳ, khớp đầu chữ', 'den ca', ['sp3']],
    ['khớp đầu chữ sau dấu ngoặc', 'hop', ['sp3']],
    ['không khớp giữa chữ', 'he', []],
    ['một phần mã hàng', 'sp1', ['sp1', 'sp10']],
    ['một phần mã vạch', '893456', ['sp1']],
    ['chỉ có khoảng trắng', '   ', []],
  ])('%s', (_label, text, expected) => {
    expect(ids(searchCatalog(items, text))).toEqual(expected)
  })

  it('trả tối đa số dòng yêu cầu', () => {
    expect(searchCatalog(items, 'sp', 2)).toHaveLength(2)
  })
})

describe('findByCode', () => {
  it.each([
    ['mã vạch', '8934567000011', 'sp1'],
    ['mã hàng không phân biệt hoa thường', ' sp10 ', 'sp10'],
  ])('tìm đúng một hàng theo %s', (_label, text, id) => {
    expect(findByCode(items, text)?.id).toBe(id)
  })

  it.each(['', 'sp', '893456'])('chữ "%s" không trùng hẳn mã nào', (text) => {
    expect(findByCode(items, text)).toBeUndefined()
  })

  it('mã vạch được ưu tiên hơn mã hàng trùng chuỗi', () => {
    const clash = [product('abc', 'Một'), product('x', 'Hai', { barcode: 'ABC' })]

    expect(findByCode(clash, 'ABC')?.id).toBe('x')
  })
})

describe('enterChoice', () => {
  it.each([
    ['trùng hẳn mã', 'sp10', 'sp10'],
    ['khớp theo tên', 'ca phe', 'sp2'],
  ])('Enter chọn hàng %s', (_label, text, id) => {
    expect(enterChoice(items, text)?.id).toBe(id)
  })

  it.each(['', 'sp', '893456', 'khong co'])('"%s" không đủ chắc để tự thêm hàng', (text) => {
    expect(enterChoice(items, text)).toBeUndefined()
  })

  it('quét mã không còn bán không thêm nhầm hàng có mã bắt đầu giống', () => {
    expect(enterChoice([product('sp10', 'Vở')], 'SP1')).toBeUndefined()
  })
})

describe('mergeCatalog', () => {
  const catalog = (list: PosProduct[], syncedAt: number): PosCatalog => ({
    warehouseId: 'kho',
    syncedAt,
    items: list,
  })

  it('thay hàng đã đổi, thêm hàng mới, giữ thứ tự theo tên và lấy mốc mới', () => {
    const merged = mergeCatalog(
      catalog(items, 1),
      catalog([product('sp2', 'Cà phê sữa', { stock: 5000 }), product('sp4', 'Dao rọc giấy')], 2),
    )

    expect(ids(merged.items)).toEqual(['sp1', 'sp3', 'sp2', 'sp4', 'sp10'])
    expect(merged.items.find((item) => item.id === 'sp2')?.stock).toBe(5000)
    expect(merged.syncedAt).toBe(2)
  })

  it('R10: hàng vừa ngừng kinh doanh bị bỏ khỏi danh mục', () => {
    const merged = mergeCatalog(
      catalog(items, 1),
      catalog([product('sp2', 'Cà phê sữa', { isActive: false })], 2),
    )

    expect(ids(merged.items)).toEqual(['sp1', 'sp3', 'sp10'])
  })

  it('không có gì đổi thì giữ nguyên danh sách', () => {
    expect(mergeCatalog(catalog(items, 1), catalog([], 2)).items).toBe(items)
  })
})
