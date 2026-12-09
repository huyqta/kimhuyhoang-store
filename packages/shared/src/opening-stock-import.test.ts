import { describe, expect, it } from 'vitest'
import { IMPORT_MAX_ITEMS } from './schemas/import-docs'
import {
  OPENING_STOCK_COLUMNS,
  type OpeningStockColumn,
  readOpeningStock,
  readOpeningStockSheet,
} from './opening-stock-import'

const LABELS: Record<OpeningStockColumn, string> = {
  code: 'Mã hàng',
  warehouse: 'Kho',
  quantity: 'Số lượng',
  costPrice: 'Giá vốn',
}

const lookups = {
  products: [
    { id: 'p-tra', code: 'TRA' },
    { id: 'p-sua', code: 'SUA' },
  ],
  warehouses: [
    { id: 'w-main', name: 'Kho chính' },
    { id: 'w-two', name: 'Kho phụ' },
  ],
}

type Cells = Parameters<typeof readOpeningStock>[0][number]['cells']

const read = (...rows: Cells[]) =>
  readOpeningStock(
    rows.map((cells, index) => ({ line: index + 2, cells })),
    lookups,
  )

const good: Cells = { code: 'TRA', warehouse: 'Kho chính', quantity: 10, costPrice: 12_000 }

describe('readOpeningStockSheet', () => {
  it('ghép cột theo tiêu đề, giữ số dòng và bỏ dòng trống', () => {
    const table = [
      ['Giá vốn*', 'Cột lạ', 'MÃ HÀNG *', 'kho', 'số lượng'],
      [12_000, 'x', 'tra', 'Kho chính', 3],
      ['', '', '', '', ''],
      [5000, '', 'sua', 'Kho phụ', 1],
    ]

    expect(readOpeningStockSheet(table, LABELS)).toEqual([
      { line: 2, cells: { costPrice: 12_000, code: 'tra', warehouse: 'Kho chính', quantity: 3 } },
      { line: 4, cells: { costPrice: 5000, code: 'sua', warehouse: 'Kho phụ', quantity: 1 } },
    ])
  })

  it('thiếu một cột bắt buộc thì không phải file mẫu', () => {
    expect(readOpeningStockSheet([['Mã hàng', 'Kho', 'Số lượng']], LABELS)).toBeNull()
    expect(readOpeningStockSheet([], LABELS)).toBeNull()
  })

  it('đủ bốn cột là bắt buộc', () => {
    expect(OPENING_STOCK_COLUMNS).toEqual(['code', 'warehouse', 'quantity', 'costPrice'])
  })
})

describe('readOpeningStock', () => {
  it('R9: số lượng × 1000 và giá vốn VNĐ đều là số nguyên, đọc từ ô số lẫn ô chữ', () => {
    const { batches, invalid } = read(good, {
      code: ' sua ',
      warehouse: 'KHO  CHÍNH',
      quantity: '1.250,5',
      costPrice: '8.000',
    })

    expect(invalid).toEqual([])
    expect(batches).toHaveLength(1)
    expect(batches[0]?.warehouseId).toBe('w-main')
    expect(batches[0]?.lines).toEqual([
      { line: 2, productId: 'p-tra', quantity: 10_000, unitPrice: 12_000 },
      { line: 3, productId: 'p-sua', quantity: 1_250_500, unitPrice: 8000 },
    ])
  })

  it('R9: số lượng 0, số âm, lẻ quá ba chữ số, tiền lẻ hoặc để trống đều là ô sai', () => {
    for (const quantity of [0, -1, 0.1 + 0.2, 'mười', '', 2_000_000]) {
      expect(read({ ...good, quantity }).invalid[0]?.problems).toEqual([
        { column: 'quantity', kind: 'invalid' },
      ])
    }
    for (const costPrice of [1.5, -1, '12,5', '', 'x']) {
      expect(read({ ...good, costPrice }).invalid[0]?.problems).toEqual([
        { column: 'costPrice', kind: 'invalid' },
      ])
    }
  })

  it('giá vốn 0 là hợp lệ (hàng nhận không mất tiền)', () => {
    expect(read({ ...good, costPrice: 0 }).invalid).toEqual([])
  })

  it('mã hàng hoặc kho không có trong hệ thống thì dòng lỗi, kèm mọi cột sai của dòng', () => {
    expect(read({ code: 'LA', warehouse: 'Kho ma', quantity: 0, costPrice: 1 }).invalid).toEqual([
      {
        line: 2,
        problems: [
          { column: 'code', kind: 'unknown' },
          { column: 'warehouse', kind: 'unknown' },
          { column: 'quantity', kind: 'invalid' },
        ],
      },
    ])
    expect(read({ ...good, code: '' }).invalid[0]?.problems).toEqual([{ column: 'code', kind: 'unknown' }])
  })

  it('hai kho cùng tên thì không đoán kho nào', () => {
    const result = readOpeningStock([{ line: 2, cells: good }], {
      ...lookups,
      warehouses: [...lookups.warehouses, { id: 'w-dup', name: 'kho chính' }],
    })

    expect(result.batches).toEqual([])
    expect(result.invalid[0]?.problems).toEqual([{ column: 'warehouse', kind: 'ambiguous' }])
  })

  it('cùng hàng, cùng kho ở hai dòng thì dòng sau bị loại; khác kho thì được', () => {
    const { batches, invalid } = read(good, good, { ...good, warehouse: 'Kho phụ' })

    expect(invalid).toEqual([{ line: 3, problems: [{ column: 'code', kind: 'duplicate' }] }])
    expect(batches.map((batch) => [batch.warehouseId, batch.lines.map((l) => l.line)])).toEqual([
      ['w-main', [2]],
      ['w-two', [4]],
    ])
  })

  it('mỗi kho một lô riêng, mỗi lô có id UUID v7 khác nhau (R13)', () => {
    const { batches } = read(good, { ...good, code: 'SUA', warehouse: 'Kho phụ' })

    expect(batches).toHaveLength(2)
    for (const batch of batches) expect(batch.id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-7/)
    expect(new Set(batches.map((batch) => batch.id)).size).toBe(2)
  })

  it('lô vượt số dòng tối đa của một phiếu thì tách thành nhiều lô cùng kho', () => {
    const products = Array.from({ length: IMPORT_MAX_ITEMS + 1 }, (_, index) => ({
      id: `p${String(index)}`,
      code: `H${String(index)}`,
    }))
    const rows = products.map(({ code }, index) => ({ line: index + 2, cells: { ...good, code } }))

    const { batches } = readOpeningStock(rows, { ...lookups, products })

    expect(batches.map((batch) => batch.lines.length)).toEqual([IMPORT_MAX_ITEMS, 1])
    expect(new Set(batches.map((batch) => batch.warehouseId))).toEqual(new Set(['w-main']))
  })
})
