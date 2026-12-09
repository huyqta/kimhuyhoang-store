// Đọc bảng ô của file nhập hàng thành dòng gửi API. Thuần dữ liệu: đọc file là việc của trình duyệt.
import type { CategoryRow } from './category-tree'
import { parseMoney } from './money'
import { parseQuantity } from './quantity'
import { ProductImportRow } from './schemas/product-import'
import { newUuid } from './uuid'

export const IMPORT_COLUMNS = [
  'code',
  'barcode',
  'name',
  'category',
  'unit',
  'salePrice',
  'costPrice',
  'minStock',
  'note',
] as const

export type ImportColumn = (typeof IMPORT_COLUMNS)[number]

export const REQUIRED_IMPORT_COLUMNS: readonly ImportColumn[] = ['name', 'unit']

export type ImportCell = string | number | boolean | undefined

export interface ImportSheetRow {
  /** Số dòng trong file, tính cả dòng tiêu đề. */
  line: number
  cells: Partial<Record<ImportColumn, ImportCell>>
}

export interface ImportProblem {
  column: ImportColumn
  kind: 'invalid' | 'unknownCategory' | 'duplicate'
}

export interface ImportRows {
  valid: { line: number; row: ProductImportRow }[]
  invalid: { line: number; problems: ImportProblem[] }[]
}

const toText = (cell: ImportCell) => String(cell ?? '').trim()

const toHeading = (cell: ImportCell) => toText(cell).replace(/\*$/, '').trim().normalize('NFC').toLowerCase()

/** Tiêu đề không khớp cột nào: dữ liệu dưới đó bị bỏ qua nên phải báo cho người dùng. */
export function unknownHeadings(table: ImportCell[][], labels: Record<ImportColumn, string>): string[] {
  const known = new Set(IMPORT_COLUMNS.map((column) => toHeading(labels[column])))
  return (table[0] ?? []).filter((cell) => toHeading(cell) !== '' && !known.has(toHeading(cell))).map(toText)
}

/**
 * R4: mã tự sinh đếm từ mã lớn nhất đã lưu, nên mọi mã gõ tay phải được ghi trước lô đầu tiên
 * có mã tự sinh, kẻo mã tự sinh chiếm mất.
 */
export const typedCodesFirst = <T extends { code: string }>(rows: T[]): T[] => [
  ...rows.filter((row) => row.code !== ''),
  ...rows.filter((row) => row.code === ''),
]

/** Ghép cột theo tiêu đề ở dòng đầu; `null` khi thiếu cột bắt buộc, tức không phải file mẫu. */
export function toImportSheet(
  table: ImportCell[][],
  labels: Record<ImportColumn, string>,
): ImportSheetRow[] | null {
  const [headings = [], ...body] = table
  const found = headings.map(toHeading)
  const columns = IMPORT_COLUMNS.map((column) => ({ column, at: found.indexOf(toHeading(labels[column])) }))
  const present = columns.filter(({ at }) => at >= 0)
  if (!REQUIRED_IMPORT_COLUMNS.every((name) => present.some(({ column }) => column === name))) return null

  return body.flatMap((cells, index) => {
    if (present.every(({ at }) => toText(cells[at]) === '')) return []
    const entries = present.map(({ column, at }) => [column, cells[at]] as const)
    return [{ line: index + 2, cells: Object.fromEntries(entries) }]
  })
}

/** R9: ô số đổi sang chữ rồi đọc như người gõ, không làm phép tính nào trên số thực. */
function toAmount(cell: ImportCell, parse: (text: string) => number | null): number | null {
  const text = typeof cell === 'number' ? String(cell).replace('.', ',') : toText(cell)
  return text === '' ? 0 : parse(text)
}

const pathKey = (names: string[]) =>
  names.map((name) => name.trim().normalize('NFC').toLowerCase()).join(' > ')

/** Đường dẫn `Cha > Con` của từng nhóm → id; `rows` theo thứ tự cây. */
function categoryPaths(rows: CategoryRow[]): Map<string, string> {
  const names: string[] = []
  return new Map(
    rows.map(({ id, name, depth }) => {
      names.splice(depth, names.length, name)
      return [pathKey(names), id]
    }),
  )
}

function readRow({ line, cells }: ImportSheetRow, paths: Map<string, string>) {
  const path = toText(cells.category)
  const categoryId = path ? paths.get(pathKey(path.split('>'))) : null
  const parsed = ProductImportRow.safeParse({
    id: newUuid(),
    code: toText(cells.code),
    barcode: toText(cells.barcode),
    name: toText(cells.name),
    categoryId: categoryId ?? null,
    unit: toText(cells.unit),
    salePrice: toAmount(cells.salePrice, parseMoney),
    costPrice: toAmount(cells.costPrice, parseMoney),
    minStock: toAmount(cells.minStock, parseQuantity),
    note: toText(cells.note),
  })

  const invalid = new Set(parsed.error?.issues.map((issue) => issue.path[0]))
  const problems = IMPORT_COLUMNS.flatMap((column): ImportProblem[] => {
    if (column === 'category') return categoryId === undefined ? [{ column, kind: 'unknownCategory' }] : []
    return invalid.has(column) ? [{ column, kind: 'invalid' }] : []
  })
  return { line, row: parsed.data, problems }
}

/** Cột của `row` đã có ở một dòng trước; chỉ ghi nhớ giá trị của dòng được nhận. */
function claim(row: ProductImportRow, seen: Set<string>): ImportProblem[] {
  const keys = (['code', 'barcode'] as const).filter((column) => row[column] !== '')
  const repeated = keys.filter((column) => seen.has(`${column}:${row[column]}`))
  if (repeated.length === 0) for (const column of keys) seen.add(`${column}:${row[column]}`)
  return repeated.map((column) => ({ column, kind: 'duplicate' }))
}

export function readImportRows(sheet: ImportSheetRow[], categories: CategoryRow[]): ImportRows {
  const paths = categoryPaths(categories)
  const seen = new Set<string>()
  const result: ImportRows = { valid: [], invalid: [] }
  for (const sheetRow of sheet) {
    const { line, row, problems } = readRow(sheetRow, paths)
    const found = row && problems.length === 0 ? claim(row, seen) : problems
    if (row && found.length === 0) result.valid.push({ line, row })
    else result.invalid.push({ line, problems: found })
  }
  return result
}
