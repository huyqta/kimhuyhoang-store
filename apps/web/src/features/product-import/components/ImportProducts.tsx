'use client'

import { type CategoryRow, IMPORT_COLUMNS, REQUIRED_IMPORT_COLUMNS } from '@kimhuyhoang/shared'
import { useMutation } from '@tanstack/react-query'
import { useId, useState } from 'react'
import { Button } from '../../../components/ui/button'
import { ErrorAlert } from '../../../components/ui/error-alert'
import { t } from '../../../i18n/vi'
import { downloadSheet } from '../../../lib/spreadsheet'
import { ImportFileError, readImportFile } from '../read-import-file'
import { ImportResult } from './ImportResult'

const HEADINGS = IMPORT_COLUMNS.map(
  (column) => `${t.productImport.columns[column]}${REQUIRED_IMPORT_COLUMNS.includes(column) ? '*' : ''}`,
)

const message = (error: Error) => (error instanceof ImportFileError ? error.message : t.errors.unexpected)

interface ImportProductsProps {
  categories: CategoryRow[]
  onHold: (held: boolean) => void
}

/** Tải file mẫu, chọn file đã điền, xem lỗi từng dòng rồi nhập. */
export function ImportProducts({ categories, onHold }: Readonly<ImportProductsProps>) {
  const id = useId()
  const [held, setHeld] = useState(false)
  const hold = (value: boolean) => {
    setHeld(value)
    onHold(value)
  }
  const template = useMutation({
    mutationFn: () => downloadSheet(t.productImport.templateFile, t.productImport.sheetName, [HEADINGS]),
  })
  const read = useMutation({ mutationFn: (file: File) => readImportFile(file, categories) })

  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-muted">{t.productImport.hint}</p>
      <p className="text-sm text-muted">{t.productImport.onlyNew}</p>
      <Button
        variant="outline"
        disabled={template.isPending}
        onClick={() => {
          template.mutate()
        }}
      >
        {t.productImport.template}
      </Button>
      {template.error && <ErrorAlert message={message(template.error)} />}
      <div className="flex flex-col gap-1">
        <label htmlFor={id} className="text-sm font-medium">
          {t.productImport.file}
        </label>
        <input
          id={id}
          type="file"
          accept=".xlsx,.xls"
          disabled={read.isPending || held}
          className="w-full text-sm file:mr-2 file:min-h-11 file:rounded-md file:border file:border-line-strong file:bg-surface file:px-3"
          onChange={(event) => {
            const [file] = event.target.files ?? []
            // Xoá lựa chọn để chọn lại đúng file đó (đã sửa) vẫn chạy.
            event.target.value = ''
            if (file) read.mutate(file)
          }}
        />
      </div>
      {read.isPending && (
        <p role="status" className="text-sm">
          {t.productImport.reading}
        </p>
      )}
      {read.error && <ErrorAlert message={message(read.error)} />}
      {/* Mỗi file đọc xong là một lượt nhập mới. */}
      {read.data && (
        <ImportResult
          key={read.submittedAt}
          file={read.data}
          onHold={hold}
          onAbandon={() => {
            hold(false)
            read.reset()
          }}
        />
      )}
    </div>
  )
}
