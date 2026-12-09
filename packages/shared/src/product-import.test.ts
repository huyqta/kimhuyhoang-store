import { describe, expect, it } from 'vitest'
import { flattenCategoryTree } from './category-tree'
import {
  IMPORT_COLUMNS,
  type ImportColumn,
  readImportRows,
  toImportSheet,
  typedCodesFirst,
  unknownHeadings,
} from './product-import'
import { ProductImportInput } from './schemas/product-import'
import { newUuid } from './uuid'

const LABELS: Record<ImportColumn, string> = {
  code: 'Mã hàng',
  barcode: 'Mã vạch',
  name: 'Tên hàng',
  category: 'Nhóm hàng',
  unit: 'Đơn vị tính',
  salePrice: 'Giá bán',
  costPrice: 'Giá vốn',
  minStock: 'Tồn tối thiểu',
  note: 'Ghi chú',
}

const categories = flattenCategoryTree([
  { id: 'drink', name: 'Đồ uống', parentId: null },
  { id: 'coffee', name: 'Cà phê', parentId: 'drink' },
])

const sheetRow = (line: number, cells: Parameters<typeof readImportRows>[0][number]['cells']) => ({
  line,
  cells: { name: 'Hàng thử', unit: 'cái', ...cells },
})

const read = (...cells: Parameters<typeof sheetRow>[1][]) =>
  readImportRows(
    cells.map((row, index) => sheetRow(index + 2, row)),
    categories,
  )

const problemsOf = (cells: Parameters<typeof sheetRow>[1]) => read(cells).invalid[0]?.problems

describe('toImportSheet', () => {
  it('ghép cột theo tiêu đề (bất kể thứ tự, hoa thường, dấu *), giữ số dòng và bỏ dòng trống', () => {
    const table = [
      ['đơn vị tính *', 'Cột lạ', 'TÊN HÀNG*'],
      ['gói', 'x', 'Trà'],
      ['', '', ''],
      ['hộp', '', 'Sữa'],
    ]

    expect(toImportSheet(table, LABELS)).toEqual([
      { line: 2, cells: { unit: 'gói', name: 'Trà' } },
      { line: 4, cells: { unit: 'hộp', name: 'Sữa' } },
    ])
  })

  it('thiếu cột bắt buộc, hoặc file rỗng, thì không phải file mẫu', () => {
    expect(toImportSheet([['Tên hàng'], ['Trà']], LABELS)).toBeNull()
    expect(toImportSheet([], LABELS)).toBeNull()
  })

  it('liệt kê tiêu đề không nhận ra để người dùng thấy cột bị bỏ qua', () => {
    expect(unknownHeadings([['Tên hàng*', 'Gia ban', '', 'đơn vị tính']], LABELS)).toEqual(['Gia ban'])
    expect(unknownHeadings([], LABELS)).toEqual([])
  })

  it('file đúng mẫu nhưng chưa có dòng nào', () => {
    expect(toImportSheet([IMPORT_COLUMNS.map((column) => LABELS[column])], LABELS)).toEqual([])
  })
})

describe('readImportRows', () => {
  it('ô trống thành giá trị mặc định, mỗi dòng nhận một id UUID v7', () => {
    const { valid, invalid } = read({})

    expect(invalid).toEqual([])
    expect(valid[0]).toMatchObject({
      line: 2,
      row: { code: '', barcode: '', categoryId: null, salePrice: 0, costPrice: 0, minStock: 0, note: '' },
    })
    expect(ProductImportInput.safeParse({ rows: valid.map(({ row }) => row) }).success).toBe(true)
  })

  it('R9: ô số và ô chữ đều thành số nguyên, không tính bằng số thực', () => {
    const { valid } = read(
      { salePrice: 25_000, costPrice: '18.000', minStock: 2.5, barcode: 8_934_563_123_456 },
      { minStock: '1.000,125', code: 'ab-1' },
    )

    expect(valid[0]?.row).toMatchObject({
      salePrice: 25_000,
      costPrice: 18_000,
      minStock: 2500,
      barcode: '8934563123456',
    })
    expect(valid[1]?.row).toMatchObject({ minStock: 1_000_125, code: 'AB-1' })
  })

  it('R9: tiền lẻ, số âm, quá ba chữ số thập phân, quá lớn đều là ô sai', () => {
    for (const salePrice of [1.5, -1, '12,5', 'mười', 2_000_000_000, 1e21, true]) {
      expect(problemsOf({ salePrice })).toEqual([{ column: 'salePrice', kind: 'invalid' }])
    }
    expect(problemsOf({ minStock: 0.1 + 0.2 })).toEqual([{ column: 'minStock', kind: 'invalid' }])
  })

  it('báo mọi cột sai của một dòng', () => {
    expect(problemsOf({ name: ' ', unit: '', code: 'có dấu' })).toEqual([
      { column: 'code', kind: 'invalid' },
      { column: 'name', kind: 'invalid' },
      { column: 'unit', kind: 'invalid' },
    ])
  })

  it('nhóm hàng ghi theo đường dẫn, không phân biệt hoa thường', () => {
    const { valid } = read({ category: 'ĐỒ UỐNG>cà phê ' }, { category: 'Đồ uống' })

    expect(valid.map(({ row }) => row.categoryId)).toEqual(['coffee', 'drink'])
    // Nhóm con phải ghi đủ đường dẫn.
    expect(problemsOf({ category: 'Cà phê' })).toEqual([{ column: 'category', kind: 'unknownCategory' }])
  })

  it('mã hoặc mã vạch lặp trong file: giữ dòng đầu, báo dòng sau', () => {
    const { valid, invalid } = read(
      { code: 'A1', barcode: '111' },
      { code: 'a1' },
      { barcode: '111' },
      {},
      {},
    )

    expect(valid.map(({ line }) => line)).toEqual([2, 5, 6])
    expect(invalid).toEqual([
      { line: 3, problems: [{ column: 'code', kind: 'duplicate' }] },
      { line: 4, problems: [{ column: 'barcode', kind: 'duplicate' }] },
    ])
  })
})

describe('typedCodesFirst', () => {
  it('đưa dòng có mã lên trước, giữ thứ tự trong mỗi nhóm', () => {
    const rows = [{ code: '' }, { code: 'B' }, { code: '', n: 2 }, { code: 'A' }]

    expect(typedCodesFirst(rows)).toEqual([rows[1], rows[3], rows[0], rows[2]])
    expect(rows[0]).toEqual({ code: '' })
  })
})

describe('ProductImportInput', () => {
  const [{ row } = { row: undefined }] = read({}).valid

  it('từ chối lô rỗng, lô quá 200 dòng và hai dòng cùng id', () => {
    const rows = Array.from({ length: 201 }, () => ({ ...row, id: newUuid() }))

    expect(ProductImportInput.safeParse({ rows: [] }).success).toBe(false)
    expect(ProductImportInput.safeParse({ rows }).success).toBe(false)
    expect(ProductImportInput.safeParse({ rows: rows.slice(1) }).success).toBe(true)
    expect(ProductImportInput.safeParse({ rows: [row, row] }).success).toBe(false)
  })
})
