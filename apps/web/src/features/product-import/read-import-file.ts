import {
  type CategoryRow,
  type ImportRows,
  PRODUCT_IMPORT_MAX_ROWS,
  readImportRows,
  toImportSheet,
  unknownHeadings,
} from '@kimhuyhoang/shared'
import { t } from '../../i18n/vi'
import { readSheet } from '../../lib/spreadsheet'

const MAX_FILE_BYTES = 5 * 1024 * 1024

/** Lỗi của cả file; `message` hiển thị được cho người dùng. */
export class ImportFileError extends Error {}

export type ImportFile = ImportRows & { ignoredColumns: string[] }

export async function readImportFile(file: File, categories: CategoryRow[]): Promise<ImportFile> {
  if (file.size > MAX_FILE_BYTES) throw new ImportFileError(t.productImport.tooBig)
  const table = await readSheet(file).catch((cause: unknown) => {
    throw new ImportFileError(t.productImport.unreadable, { cause })
  })
  const sheet = toImportSheet(table, t.productImport.columns)
  if (!sheet) throw new ImportFileError(t.productImport.wrongTemplate)
  if (sheet.length === 0) throw new ImportFileError(t.productImport.noRows)
  if (sheet.length > PRODUCT_IMPORT_MAX_ROWS) {
    throw new ImportFileError(t.productImport.tooManyRows(PRODUCT_IMPORT_MAX_ROWS))
  }
  const ignoredColumns = unknownHeadings(table, t.productImport.columns)
  return { ...readImportRows(sheet, categories), ignoredColumns }
}
