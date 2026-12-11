'use client'

import { formatCount } from '@kimhuyhoang/shared'
import { useEffect } from 'react'
import { DocumentActionBar, DocumentBody } from '../../../components/layout/document-editor'
import { Button } from '../../../components/ui/button'
import { ErrorAlert } from '../../../components/ui/error-alert'
import { t } from '../../../i18n/vi'
import { errorMessage } from '../../../lib/api/errors'
import { formatTotal } from '../../inventory-docs/format-total'
import { type RefusedBatch, useSendOpeningStock } from '../queries'
import type { OpeningStockFile } from '../read-file'

const problemText = ({ column, kind }: OpeningStockFile['invalid'][number]['problems'][number]) =>
  t.openingStock.problems[kind](t.openingStock.columns[column])

function ProblemList({ title, items }: Readonly<{ title: string; items: { key: string; text: string }[] }>) {
  return (
    <div className="flex flex-col gap-1 text-sm">
      <p className="font-medium">{title}</p>
      <ul aria-label={title} className="max-h-48 overflow-y-auto border-l-4 border-danger pl-3">
        {items.map(({ key, text }) => (
          <li key={key}>{text}</li>
        ))}
      </ul>
    </div>
  )
}

/** Báo số đã nhập, và những phiếu bị từ chối kèm số dòng trong file. */
function Outcome({ file, refused }: Readonly<{ file: OpeningStockFile; refused: RefusedBatch[] }>) {
  const refusedLines = refused.reduce((count, { batch }) => count + batch.lines.length, 0)
  return (
    <>
      <p role="status" className="font-medium">
        {t.openingStock.done(file.lineCount - refusedLines, file.batches.length - refused.length)}
      </p>
      {refused.length > 0 && (
        <ProblemList
          title={t.openingStock.refused(refused.length)}
          items={refused.map(({ batch, reason }) => ({
            key: batch.id,
            text: t.openingStock.refusedLines(batch.lines.map(({ line }) => line).join(', '), reason),
          }))}
        />
      )}
      {refused.length > 0 && <p className="text-sm">{t.openingStock.reimportRefused}</p>}
      {file.invalid.length > 0 && <p className="text-sm">{t.openingStock.reimport}</p>}
    </>
  )
}

interface OpeningStockResultProps {
  file: OpeningStockFile
  /** Đang gửi hoặc còn dở: khoá ô chọn file. */
  onHold: (held: boolean) => void
  /** Bỏ file đang gửi dở. */
  onAbandon: () => void
}

/** Xem trước file đã đọc, gửi các phiếu hợp lệ, rồi báo kết quả. */
export function OpeningStockResult({ file, onHold, onAbandon }: Readonly<OpeningStockResultProps>) {
  const { mutate, data: refused, error, isPending, sent } = useSendOpeningStock()
  const { batches, invalid, lineCount } = file
  // Chọn lại file sinh id mới, nên giữ nguyên file này cho tới khi gửi xong hoặc người dùng bỏ.
  const send = () => {
    onHold(true)
    mutate(batches, {
      onSuccess: () => {
        onHold(false)
      },
    })
  }
  const unfinished = isPending || error !== null

  // R13: id phiếu chỉ nằm trong trang này; đóng hay tải lại giữa chừng thì không biết phiếu nào đã lưu.
  useEffect(() => {
    if (!unfinished) return
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault()
    }
    window.addEventListener('beforeunload', warn)
    return () => {
      window.removeEventListener('beforeunload', warn)
    }
  }, [unfinished])

  // Phiếu bị từ chối không được tính vào tổng.
  const refusedIds = new Set(refused?.map(({ batch }) => batch.id))
  const counted = batches.filter(({ id }) => !refusedIds.has(id)).flatMap(({ lines }) => lines)

  return (
    <>
      <DocumentBody title={t.importDocs.lines}>
        {file.ignoredColumns.length > 0 && (
          <ErrorAlert message={t.openingStock.ignoredColumns(file.ignoredColumns.join(', '))} />
        )}
        <p className="text-sm">{t.openingStock.validRows(lineCount, batches.length)}</p>
        {invalid.length > 0 && (
          <ProblemList
            title={t.openingStock.invalidRows(invalid.length)}
            items={invalid.map(({ line, problems }) => ({
              key: String(line),
              text: t.openingStock.line(line, problems.map(problemText).join('; ')),
            }))}
          />
        )}
        {refused && <Outcome file={file} refused={refused} />}
      </DocumentBody>
      <DocumentActionBar
        totals={[
          { label: t.docTable.lines, value: formatCount(counted.length) },
          { label: t.documentEditor.total, value: formatTotal(counted) },
        ]}
        notice={
          <>
            {error && (
              <>
                <ErrorAlert message={errorMessage(error)} />
                <p className="text-sm">{t.openingStock.interrupted(sent, batches.length)}</p>
              </>
            )}
            {unfinished && <p className="text-xs text-muted">{t.openingStock.held}</p>}
          </>
        }
      >
        {error && (
          <Button variant="outline" onClick={onAbandon}>
            {t.openingStock.abandon}
          </Button>
        )}
        {!refused && lineCount > 0 && (
          <Button disabled={isPending} onClick={send}>
            {isPending
              ? t.openingStock.progress(sent, batches.length)
              : error
                ? t.openingStock.resend
                : t.openingStock.submit(lineCount)}
          </Button>
        )}
      </DocumentActionBar>
    </>
  )
}
