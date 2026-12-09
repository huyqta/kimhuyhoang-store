'use client'

import { useEffect } from 'react'
import { Button } from '../../../components/ui/button'
import { ErrorAlert } from '../../../components/ui/error-alert'
import { t } from '../../../i18n/vi'
import { errorMessage } from '../../../lib/api/errors'
import { useSendOpeningStock } from '../queries'
import type { OpeningStockFile } from '../read-file'

const problemText = ({ column, kind }: OpeningStockFile['invalid'][number]['problems'][number]) =>
  t.openingStock.problems[kind](t.openingStock.columns[column])

interface OpeningStockResultProps {
  file: OpeningStockFile
  /** Đang gửi hoặc còn dở: khoá ô chọn file. */
  onHold: (held: boolean) => void
  /** Bỏ file đang gửi dở. */
  onAbandon: () => void
}

/** Xem trước file đã đọc, gửi các phiếu hợp lệ, rồi báo kết quả. */
export function OpeningStockResult({ file, onHold, onAbandon }: Readonly<OpeningStockResultProps>) {
  const { mutate, isSuccess, error, isPending, sent } = useSendOpeningStock()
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
  const title = t.openingStock.invalidRows(invalid.length)
  const unfinished = isPending || error !== null

  // R13: id phiếu chỉ nằm trong trang này; đóng hay tải lại giữa chừng rồi chọn lại file sẽ nhập hai lần.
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

  return (
    <div className="flex flex-col gap-3">
      {file.ignoredColumns.length > 0 && (
        <ErrorAlert message={t.openingStock.ignoredColumns(file.ignoredColumns.join(', '))} />
      )}
      <p className="text-sm">{t.openingStock.validRows(lineCount, batches.length)}</p>
      {invalid.length > 0 && (
        <div className="flex flex-col gap-1 text-sm">
          <p className="font-medium">{title}</p>
          <ul aria-label={title} className="max-h-48 overflow-y-auto border-l-4 border-accent pl-3">
            {invalid.map(({ line, problems }) => (
              <li key={line}>{t.openingStock.line(line, problems.map(problemText).join('; '))}</li>
            ))}
          </ul>
        </div>
      )}
      {error && (
        <>
          <ErrorAlert message={errorMessage(error)} />
          <p className="text-sm">{t.openingStock.interrupted(sent, batches.length)}</p>
        </>
      )}
      {isSuccess ? (
        <>
          <p role="status" className="font-medium">
            {t.openingStock.done(lineCount, batches.length)}
          </p>
          {invalid.length > 0 && <p className="text-sm">{t.openingStock.reimport}</p>}
        </>
      ) : (
        lineCount > 0 && (
          <Button disabled={isPending} onClick={send}>
            {isPending
              ? t.openingStock.progress(sent, batches.length)
              : error
                ? t.openingStock.resend
                : t.openingStock.submit(lineCount)}
          </Button>
        )
      )}
      {(isPending || error) && <p className="text-sm text-ink/70">{t.openingStock.held}</p>}
      {error && (
        <Button variant="outline" onClick={onAbandon}>
          {t.openingStock.abandon}
        </Button>
      )}
    </div>
  )
}
