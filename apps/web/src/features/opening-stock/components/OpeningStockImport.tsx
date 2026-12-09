'use client'

import { OPENING_STOCK_COLUMNS } from '@kimhuyhoang/shared'
import { useMutation } from '@tanstack/react-query'
import Link from 'next/link'
import { useId, useState } from 'react'
import { Button } from '../../../components/ui/button'
import { ErrorAlert } from '../../../components/ui/error-alert'
import { LoadError } from '../../../components/ui/load-error'
import { Loading } from '../../../components/ui/loading'
import { t } from '../../../i18n/vi'
import { errorMessage } from '../../../lib/api/errors'
import { downloadSheet } from '../../../lib/spreadsheet'
import { useStoreChoices } from '../../stores/queries'
import { OpeningStockFileError, readOpeningStockFile } from '../read-file'
import { OpeningStockResult } from './OpeningStockResult'

// Cả bốn cột đều bắt buộc.
const HEADINGS = OPENING_STOCK_COLUMNS.map((column) => `${t.openingStock.columns[column]}*`)

const message = (error: Error) =>
  error instanceof OpeningStockFileError ? error.message : errorMessage(error)

function Importer() {
  const id = useId()
  const [held, setHeld] = useState(false)
  const template = useMutation({
    mutationFn: () => downloadSheet(t.openingStock.templateFile, t.openingStock.sheetName, [HEADINGS]),
  })
  const read = useMutation({ mutationFn: readOpeningStockFile })

  return (
    <div className="flex max-w-2xl flex-col gap-3">
      <p className="text-sm text-ink/70">{t.openingStock.hint}</p>
      <Button
        variant="outline"
        className="self-start"
        disabled={template.isPending}
        onClick={() => {
          template.mutate()
        }}
      >
        {t.openingStock.template}
      </Button>
      {template.error && <ErrorAlert message={message(template.error)} />}
      <div className="flex flex-col gap-1">
        <label htmlFor={id} className="text-sm font-medium">
          {t.openingStock.file}
        </label>
        <input
          id={id}
          type="file"
          accept=".xlsx,.xls"
          disabled={read.isPending || held}
          className="w-full text-sm file:mr-2 file:min-h-11 file:rounded-md file:border file:border-ink/20 file:bg-white file:px-3"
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
          {t.openingStock.reading}
        </p>
      )}
      {read.error && <ErrorAlert message={message(read.error)} />}
      {/* Mỗi file đọc xong là một lượt nhập mới. */}
      {read.data && (
        <OpeningStockResult
          key={read.submittedAt}
          file={read.data}
          onHold={setHeld}
          onAbandon={() => {
            setHeld(false)
            read.reset()
          }}
        />
      )}
    </div>
  )
}

/** F3: nhập tồn đầu kỳ từ Excel cho cửa hàng đang làm việc; chỉ Admin vào được màn này. */
export function OpeningStockImport() {
  const choices = useStoreChoices()
  let body = <Loading />
  if (choices.error) {
    body = <LoadError error={choices.error} onRetry={() => void choices.refetch()} />
  } else if (choices.data) {
    body = choices.data.currentStoreId ? <Importer /> : <p>{t.openingStock.pickStore}</p>
  }
  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-bold tracking-tight">{t.openingStock.title}</h1>
      <Link href="/inventory-docs/" className="inline-flex min-h-11 items-center self-start underline">
        {t.openingStock.backToList}
      </Link>
      {body}
    </div>
  )
}
