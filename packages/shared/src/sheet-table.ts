// Đọc bảng ô của file Excel theo tiêu đề cột; dùng chung cho các màn nhập từ file.
export type ImportCell = string | number | boolean | undefined

export interface SheetRow<Column extends string> {
  /** Số dòng trong file, tính cả dòng tiêu đề. */
  line: number
  cells: Partial<Record<Column, ImportCell>>
}

export const toText = (cell: ImportCell) => String(cell ?? '').trim()

const toHeading = (cell: ImportCell) => toText(cell).replace(/\*$/, '').trim().normalize('NFC').toLowerCase()

/** Tiêu đề không khớp cột nào: dữ liệu dưới đó bị bỏ qua nên phải báo cho người dùng. */
export function unknownColumnHeadings<Column extends string>(
  table: ImportCell[][],
  labels: Record<Column, string>,
  columns: readonly Column[],
): string[] {
  const known = new Set(columns.map((column) => toHeading(labels[column])))
  return (table[0] ?? []).filter((cell) => toHeading(cell) !== '' && !known.has(toHeading(cell))).map(toText)
}

/** Ghép cột theo tiêu đề ở dòng đầu; `null` khi thiếu cột bắt buộc, tức không phải file mẫu. */
export function readColumns<Column extends string>(
  table: ImportCell[][],
  labels: Record<Column, string>,
  columns: readonly Column[],
  required: readonly Column[],
): SheetRow<Column>[] | null {
  const [headings = [], ...body] = table
  const found = headings.map(toHeading)
  const located = columns.map((column) => ({ column, at: found.indexOf(toHeading(labels[column])) }))
  const present = located.filter(({ at }) => at >= 0)
  if (!required.every((name) => present.some(({ column }) => column === name))) return null

  return body.flatMap((cells, index) => {
    if (present.every(({ at }) => toText(cells[at]) === '')) return []
    const entries = present.map(({ column, at }) => [column, cells[at]] as const)
    return [{ line: index + 2, cells: Object.fromEntries(entries) as SheetRow<Column>['cells'] }]
  })
}

/** R9: ô số đổi sang chữ để đọc như người gõ, không làm phép tính nào trên số thực. */
export const amountText = (cell: ImportCell): string =>
  typeof cell === 'number' ? String(cell).replace('.', ',') : toText(cell)
