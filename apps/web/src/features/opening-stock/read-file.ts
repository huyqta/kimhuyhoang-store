import {
  OPENING_STOCK_MAX_ROWS,
  type OpeningStockRows,
  readOpeningStock,
  readOpeningStockSheet,
  unknownOpeningStockHeadings,
} from '@kimhuyhoang/shared'
import { t } from '../../i18n/vi'
import { readSheet } from '../../lib/spreadsheet'
import { fetchLookups } from './queries'

const MAX_FILE_BYTES = 5 * 1024 * 1024

/** Lỗi của cả file; `message` hiển thị được cho người dùng. */
export class OpeningStockFileError extends Error {}

export type OpeningStockFile = OpeningStockRows & { ignoredColumns: string[]; lineCount: number }

export async function readOpeningStockFile(file: File): Promise<OpeningStockFile> {
  if (file.size > MAX_FILE_BYTES) throw new OpeningStockFileError(t.openingStock.tooBig)
  const table = await readSheet(file).catch((cause: unknown) => {
    throw new OpeningStockFileError(t.openingStock.unreadable, { cause })
  })
  const sheet = readOpeningStockSheet(table, t.openingStock.columns)
  if (!sheet) throw new OpeningStockFileError(t.openingStock.wrongTemplate)
  if (sheet.length === 0) throw new OpeningStockFileError(t.openingStock.noRows)
  if (sheet.length > OPENING_STOCK_MAX_ROWS) {
    throw new OpeningStockFileError(t.openingStock.tooManyRows(OPENING_STOCK_MAX_ROWS))
  }
  const rows = readOpeningStock(sheet, await fetchLookups())
  return {
    ...rows,
    ignoredColumns: unknownOpeningStockHeadings(table, t.openingStock.columns),
    lineCount: rows.batches.reduce((count, batch) => count + batch.lines.length, 0),
  }
}
