'use client'

import { type ExcelSheet, toVnDateString } from '@kimhuyhoang/shared'
import { useMutation } from '@tanstack/react-query'
import { Download } from 'lucide-react'
import { t } from '../../i18n/vi'
import { errorMessage } from '../../lib/api/errors'
import { downloadWorkbook } from '../../lib/spreadsheet'
import { Button } from './button'
import { ErrorAlert } from './error-alert'

type BuildSheets = () => ExcelSheet[] | Promise<ExcelSheet[]>

interface ExportButtonProps {
  /** Tên bảng được xuất, để phân biệt khi một trang có nhiều nút. */
  name: string
  /** Phần đầu của tên file. */
  fileName: string
  /** Khoảng ngày đang lọc, ghi vào tên file; bỏ trống thì ghi ngày xuất. */
  period?: { from?: string; to?: string }
  /** Ghi chú khi rê chuột, ví dụ phạm vi dữ liệu được xuất. */
  hint?: string
  /** `undefined` khi dữ liệu chưa tải xong. */
  sheets: BuildSheets | undefined
}

/** `tu-2026-03-01-den-2026-03-31`; không giới hạn đầu nào thì `tat-ca`. */
const periodName = ({ from, to }: { from?: string; to?: string }) =>
  [from && `tu-${from}`, to && `den-${to}`].filter(Boolean).join('-') || 'tat-ca'

/** F7: xuất ra Excel, tạo file ngay trên trình duyệt. */
export function ExportButton({ name, fileName, period, hint, sheets }: Readonly<ExportButtonProps>) {
  const download = useMutation({
    mutationFn: async (build: BuildSheets) => {
      const sheets = await build()
      const dates = period ? periodName(period) : toVnDateString(Date.now())
      await downloadWorkbook(`${fileName}-${dates}.xlsx`, sheets)
    },
    // Dữ liệu đã tải thì mất mạng vẫn xuất được; cần tải thêm mà lỗi thì phải báo.
    networkMode: 'always',
  })

  return (
    <>
      <Button
        variant="outline"
        aria-label={t.excel.exportOf(name)}
        title={hint}
        disabled={!sheets || download.isPending}
        onClick={() => {
          if (sheets) download.mutate(sheets)
        }}
      >
        <Download aria-hidden className="size-4" />
        {t.excel.export}
      </Button>
      {download.error && <ErrorAlert message={errorMessage(download.error)} />}
    </>
  )
}
