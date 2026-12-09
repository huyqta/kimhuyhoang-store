// F3: đọc bảng ô của file tồn đầu kỳ thành các phiếu nhập gửi API. Thuần dữ liệu: đọc file và
// tải danh mục hàng, kho là việc của trình duyệt.
import { parseMoney } from './money'
import { parseQuantity } from './quantity'
import { IMPORT_MAX_ITEMS } from './schemas/import-docs'
import { Amount } from './schemas/products'
import {
  type ImportCell,
  readColumns,
  type SheetRow,
  amountText,
  toText,
  unknownColumnHeadings,
} from './sheet-table'
import { newUuid } from './uuid'

export const OPENING_STOCK_COLUMNS = ['code', 'warehouse', 'quantity', 'costPrice'] as const

export type OpeningStockColumn = (typeof OPENING_STOCK_COLUMNS)[number]

/** Chặn file quá lớn làm cạn hạn mức ghi mỗi ngày của D1. */
export const OPENING_STOCK_MAX_ROWS = 2000

export interface OpeningStockProblem {
  column: OpeningStockColumn
  /** `unknown`: không có trong hệ thống; `ambiguous`: nhiều kho trùng tên. */
  kind: 'invalid' | 'unknown' | 'ambiguous' | 'duplicate'
}

interface OpeningStockLine {
  /** Số dòng trong file, để báo lỗi từ máy chủ theo số dòng. */
  line: number
  productId: string
  /** R9: số lượng × 1000, luôn dương. */
  quantity: number
  /** R9: giá vốn, VNĐ. */
  unitPrice: number
}

/** Một phiếu nhập tồn đầu kỳ: một kho, tối đa `IMPORT_MAX_ITEMS` dòng. */
export interface OpeningStockBatch {
  /** R13: id phiếu sinh ngay khi đọc file, nên gửi lại không tạo phiếu thứ hai. */
  id: string
  warehouseId: string
  lines: OpeningStockLine[]
}

export interface OpeningStockRows {
  batches: OpeningStockBatch[]
  invalid: { line: number; problems: OpeningStockProblem[] }[]
}

export interface OpeningStockLookups {
  products: { id: string; code: string }[]
  warehouses: { id: string; name: string }[]
}

export type OpeningStockSheetRow = SheetRow<OpeningStockColumn>

export const readOpeningStockSheet = (
  table: ImportCell[][],
  labels: Record<OpeningStockColumn, string>,
): OpeningStockSheetRow[] | null => readColumns(table, labels, OPENING_STOCK_COLUMNS, OPENING_STOCK_COLUMNS)

export const unknownOpeningStockHeadings = (
  table: ImportCell[][],
  labels: Record<OpeningStockColumn, string>,
): string[] => unknownColumnHeadings(table, labels, OPENING_STOCK_COLUMNS)

const codeKey = (text: string) => text.trim().toUpperCase()
const nameKey = (text: string) => text.normalize('NFC').replace(/\s+/g, ' ').trim().toLowerCase()

/** Mã (hoặc tên) → id; khoá xuất hiện hai lần thì ghi `null` để không đoán. */
function indexBy<Item extends { id: string }>(items: Item[], key: (item: Item) => string) {
  const index = new Map<string, string | null>()
  for (const item of items) index.set(key(item), index.has(key(item)) ? null : item.id)
  return index
}

const amountOf = (cell: ImportCell, parse: (text: string) => number | null): number | null => {
  const text = amountText(cell)
  const value = text === '' ? null : parse(text)
  return value !== null && Amount.safeParse(value).success ? value : null
}

function readLine(
  { line, cells }: OpeningStockSheetRow,
  products: Map<string, string | null>,
  warehouses: Map<string, string | null>,
) {
  const problems: OpeningStockProblem[] = []
  const productId = products.get(codeKey(toText(cells.code)))
  if (!productId) problems.push({ column: 'code', kind: 'unknown' })
  const warehouseKey = nameKey(toText(cells.warehouse))
  const warehouseId = warehouses.get(warehouseKey)
  if (warehouseId === undefined) problems.push({ column: 'warehouse', kind: 'unknown' })
  if (warehouseId === null) problems.push({ column: 'warehouse', kind: 'ambiguous' })
  const quantity = amountOf(cells.quantity, parseQuantity)
  if (!quantity) problems.push({ column: 'quantity', kind: 'invalid' })
  const unitPrice = amountOf(cells.costPrice, parseMoney)
  if (unitPrice === null) problems.push({ column: 'costPrice', kind: 'invalid' })
  if (problems.length > 0 || !productId || !warehouseId || !quantity || unitPrice === null) {
    return { line, problems }
  }
  return { line, problems, warehouseId, entry: { line, productId, quantity, unitPrice } }
}

function chunk<Item>(items: Item[], size: number): Item[][] {
  const chunks: Item[][] = []
  for (let start = 0; start < items.length; start += size) chunks.push(items.slice(start, start + size))
  return chunks
}

/**
 * Mỗi kho một nhóm phiếu (thứ tự kho theo lần xuất hiện đầu tiên). Một hàng ở một kho chỉ được
 * khai một lần: schema phiếu không cho trùng dòng và hai số tồn đầu kỳ thì không biết lấy số nào.
 */
export function readOpeningStock(
  sheet: OpeningStockSheetRow[],
  lookups: OpeningStockLookups,
): OpeningStockRows {
  const products = indexBy(lookups.products, ({ code }) => codeKey(code))
  const warehouses = indexBy(lookups.warehouses, ({ name }) => nameKey(name))
  const seen = new Set<string>()
  const byWarehouse = new Map<string, OpeningStockLine[]>()
  const invalid: OpeningStockRows['invalid'] = []

  for (const row of sheet) {
    const { line, problems, warehouseId, entry } = readLine(row, products, warehouses)
    if (!entry || !warehouseId) {
      invalid.push({ line, problems })
      continue
    }
    const key = `${warehouseId}:${entry.productId}`
    if (seen.has(key)) {
      invalid.push({ line, problems: [{ column: 'code', kind: 'duplicate' }] })
      continue
    }
    seen.add(key)
    byWarehouse.set(warehouseId, [...(byWarehouse.get(warehouseId) ?? []), entry])
  }

  const batches = [...byWarehouse].flatMap(([warehouseId, lines]) =>
    chunk(lines, IMPORT_MAX_ITEMS).map((part) => ({ id: newUuid(), warehouseId, lines: part })),
  )
  return { batches, invalid }
}
