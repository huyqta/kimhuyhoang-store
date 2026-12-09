// Đọc, tạo file Excel trên trình duyệt. SheetJS nặng nên chỉ tải khi thật sự dùng.
import type { ImportCell } from '@kimhuyhoang/shared'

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
