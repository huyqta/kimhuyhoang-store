'use client'

import type { ImportRows, ProductImportResult } from '@kimhuyhoang/shared'
import { Button } from '../../../components/ui/button'
import { ErrorAlert } from '../../../components/ui/error-alert'
import { t } from '../../../i18n/vi'
import { errorMessage } from '../../../lib/api/errors'
import { useImportProducts } from '../queries'
import type { ImportFile } from '../read-import-file'

interface Line {
  line: number
  text: string
}

function Lines({ title, lines }: Readonly<{ title: string; lines: Line[] }>) {
  if (lines.length === 0) return null
  return (
    <div className="flex flex-col gap-1 text-sm">
      <p className="font-medium">{title}</p>
      <ul aria-label={title} className="max-h-48 overflow-y-auto border-l-4 border-danger pl-3">
        {lines.map(({ line, text }) => (
          <li key={line}>{t.productImport.line(line, text)}</li>
        ))}
      </ul>
    </div>
  )
}

/** Cho xem trước nhóm sắp tạo, để tên gõ sai không thành nhóm rác. */
function NewCategories({ names }: Readonly<{ names: string[] }>) {
  if (names.length === 0) return null
  const title = t.productImport.newCategories(names.length)
  return (
    <div className="flex flex-col gap-1 text-sm">
      <p className="font-medium">{title}</p>
      <ul aria-label={title} className="max-h-48 overflow-y-auto border-l-4 border-line-strong pl-3">
        {names.map((name) => (
          <li key={name}>{name}</li>
        ))}
      </ul>
    </div>
  )
}

const invalidLines = ({ invalid }: ImportRows): Line[] =>
  invalid.map(({ line, problems }) => ({
    line,
    text: problems
      .map(({ column, kind }) => t.productImport.problems[kind](t.productImport.columns[column]))
      .join('; '),
  }))

/** Dòng máy chủ từ chối, đổi từ id về số dòng trong file. */
function rejectedLines({ valid }: ImportRows, failed: ProductImportResult['failed']): Line[] {
  const lineOf = new Map(valid.map(({ line, row }) => [row.id, line]))
  return failed
    .map(({ id, reason }) => ({ line: lineOf.get(id) ?? 0, text: t.productImport.rejected[reason] }))
    .sort((a, b) => a.line - b.line)
}

interface ImportResultProps {
  file: ImportFile
  /** Đang gửi hoặc còn dở: khoá ô chọn file và nút đóng. */
  onHold: (held: boolean) => void
  /** Bỏ file đang gửi dở. */
  onAbandon: () => void
}

/** Xem trước file đã đọc, gửi các dòng hợp lệ, rồi báo kết quả. */
export function ImportResult({ file, onHold, onAbandon }: Readonly<ImportResultProps>) {
  const { mutate, data, error, isPending, sent } = useImportProducts()
  const total = file.valid.length
  // Chọn lại file sinh id mới, nên giữ nguyên file này cho tới khi gửi xong hoặc người dùng bỏ.
  const send = () => {
    onHold(true)
    mutate(file.valid, {
      onSuccess: () => {
        onHold(false)
      },
    })
  }
  const invalid = invalidLines(file)

  return (
    <div className="flex flex-col gap-3">
      {file.ignoredColumns.length > 0 && (
        <ErrorAlert message={t.productImport.ignoredColumns(file.ignoredColumns.join(', '))} />
      )}
      <p className="text-sm">{t.productImport.validRows(total)}</p>
      {!data && <NewCategories names={file.newCategories} />}
      <Lines title={t.productImport.invalidRows(invalid.length)} lines={invalid} />
      {error && (
        <>
          <ErrorAlert message={errorMessage(error)} />
          <p className="text-sm">{t.productImport.interrupted(sent)}</p>
        </>
      )}
      {data ? (
        <>
          <p role="status" className="font-medium">
            {t.productImport.done(total - data.length)}
          </p>
          <Lines title={t.productImport.rejectedRows(data.length)} lines={rejectedLines(file, data)} />
          {invalid.length + data.length > 0 && <p className="text-sm">{t.productImport.reimport}</p>}
        </>
      ) : (
        total > 0 && (
          <Button disabled={isPending} onClick={send}>
            {isPending
              ? t.productImport.progress(sent, total)
              : error
                ? t.productImport.resend
                : t.productImport.submit(total)}
          </Button>
        )
      )}
      {(isPending || error) && <p className="text-sm text-muted">{t.productImport.held}</p>}
      {error && (
        <Button variant="outline" onClick={onAbandon}>
          {t.productImport.abandon}
        </Button>
      )}
    </div>
  )
}
