// Đọc, tạo file Excel trên trình duyệt. SheetJS nặng nên chỉ tải khi thật sự dùng.
import type { ExcelSheet, ImportCell } from '@kimhuyhoang/shared'

const load = () => import('xlsx')

/** Các ô của trang tính đầu tiên, tính từ dòng 1 để số dòng khớp với file. */
export async function readSheet(file: File): Promise<ImportCell[][]> {
  const { read, utils } = await load()
  const book = read(await file.arrayBuffer())
  const sheet = book.Sheets[book.SheetNames[0] ?? '']
  return sheet ? utils.sheet_to_json<ImportCell[]>(sheet, { header: 1, defval: '', range: 0 }) : []
}

export async function downloadSheet(fileName: string, sheetName: string, rows: string[][]) {
  const { utils, writeFile } = await load()
  const sheet = utils.aoa_to_sheet(rows)
  sheet['!cols'] = (rows[0] ?? []).map(() => ({ wch: 18 }))
  const book = utils.book_new(sheet, sheetName)
  writeFile(book, fileName)
}

// Đủ cho số tiền hàng chục tỷ, hẹp hơn thì Excel hiện `####`.
const MIN_WIDTH = 18
const MAX_WIDTH = 60

/** Cột đủ rộng cho chữ dài nhất của nó, trong khoảng đọc được. */
const widthsOf = ({ rows }: ExcelSheet) =>
  (rows[0] ?? []).map((_, column) => ({
    wch: rows.reduce((width, row) => {
      const cell = row[column]
      return cell?.t === 's' ? Math.min(MAX_WIDTH, Math.max(width, cell.v.length + 2)) : width
    }, MIN_WIDTH),
  }))

export async function downloadWorkbook(fileName: string, sheets: ExcelSheet[]) {
  const { utils, writeFile } = await load()
  const book = utils.book_new()
  for (const content of sheets) {
    const sheet = utils.aoa_to_sheet(content.rows)
    sheet['!cols'] = widthsOf(content)
    utils.book_append_sheet(book, sheet, content.name)
  }
  writeFile(book, fileName, { compression: true })
}
