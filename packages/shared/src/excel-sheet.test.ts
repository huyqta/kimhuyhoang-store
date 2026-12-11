import { describe, expect, it } from 'vitest'
import { type ExcelColumn, excelSheet } from './excel-sheet'

const cellOf = (format: ExcelColumn<null>['format'], value: string | number) =>
  excelSheet('Trang', [{ header: 'Cột', ...(format && { format }), value: () => value }], [null]).rows[1]?.[0]

describe('excelSheet', () => {
  it('dòng đầu là tiêu đề, mỗi dòng dữ liệu theo đúng thứ tự cột', () => {
    const sheet = excelSheet<{ name: string; total: number }>(
      'Hoá đơn',
      [
        { header: 'Tên', value: (row) => row.name },
        { header: 'Tổng', format: 'money', value: (row) => row.total },
      ],
      [{ name: 'An', total: 5000 }],
    )

    expect(sheet.name).toBe('Hoá đơn')
    expect(sheet.rows).toEqual([
      [
        { t: 's', v: 'Tên' },
        { t: 's', v: 'Tổng' },
      ],
      [
        { t: 's', v: 'An' },
        { t: 'n', v: 5000, z: '#,##0"đ"' },
      ],
    ])
  })

  it('R9: tiền là số nguyên có định dạng đồng, giữ dấu âm', () => {
    expect(cellOf('money', -1_250_000)).toEqual({ t: 'n', v: -1_250_000, z: '#,##0"đ"' })
  })

  it.each([
    [5000, 5, '#,##0'],
    [1500, 1.5, '#,##0.###'],
    [-250, -0.25, '#,##0.###'],
    [0, 0, '#,##0'],
  ])('R9: số lượng %i (× 1000) hiện thành %d', (milli, shown, z) => {
    expect(cellOf('quantity', milli)).toEqual({ t: 'n', v: shown, z })
  })

  it('số đếm không có đơn vị', () => {
    expect(cellOf('count', 1200)).toEqual({ t: 'n', v: 1200, z: '#,##0' })
  })

  it.each([
    // 2026-03-05 00:00 và 23:59 giờ Việt Nam là cùng một ngày trong Excel (46086).
    ['2026-03-05T00:00:00+07:00', 46_086],
    ['2026-03-05T23:59:59+07:00', 46_086],
    ['2026-03-06T00:00:00+07:00', 46_087],
  ])('ngày %s là ngày Excel theo giờ Việt Nam', (iso, serial) => {
    expect(cellOf('date', Date.parse(iso))).toEqual({ t: 'n', v: serial, z: 'dd/mm/yyyy' })
  })

  it('tháng hiện dạng mm/yyyy', () => {
    expect(cellOf('month', Date.parse('2026-03-01T00:00:00+07:00'))).toEqual({
      t: 'n',
      v: 46_082,
      z: 'mm/yyyy',
    })
  })

  it('chữ ở cột số (dòng tổng cộng) giữ là chữ', () => {
    expect(cellOf('date', 'Tổng cộng')).toEqual({ t: 's', v: 'Tổng cộng' })
  })

  it('chữ bắt đầu bằng "=" không thành công thức', () => {
    expect(cellOf(undefined, '=1+1')).toEqual({ t: 's', v: '=1+1' })
  })
})
