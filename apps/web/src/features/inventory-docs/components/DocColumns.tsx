import { formatVnDateTime } from '@kimhuyhoang/shared'
import Link from 'next/link'
import type { DataColumn } from '../../../components/layout/data-table'
import { type DocStatus, StatusBadge } from '../../../components/ui/status-badge'
import { t } from '../../../i18n/vi'

interface DocListItem {
  id: string
  docNo: string
  status: DocStatus
  itemCount: number
  createdAt: number
}

interface DocColumnsOptions<Row> {
  /** Đường dẫn mở phiếu. */
  hrefOf: (doc: Row) => string
  openLabel: (docNo: string) => string
  /** Cột riêng của từng loại phiếu, đặt giữa Trạng thái và Số dòng. */
  extra: DataColumn<Row>[]
}

/** Cột chung của các bảng phiếu kho: số phiếu (bấm để mở), trạng thái, số dòng, ngày tạo. */
export function docColumns<Row extends DocListItem>({
  hrefOf,
  openLabel,
  extra,
}: Readonly<DocColumnsOptions<Row>>): DataColumn<Row>[] {
  return [
    {
      id: 'docNo',
      header: t.docTable.docNo,
      cell: (doc) => (
        <Link
          href={hrefOf(doc)}
          aria-label={openLabel(doc.docNo)}
          className="font-medium text-brand underline-offset-2 after:absolute after:inset-0 after:rounded-md hover:underline focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-brand"
        >
          {doc.docNo}
        </Link>
      ),
      fixed: true,
      priority: true,
    },
    { id: 'status', header: t.table.status, cell: (doc) => <StatusBadge status={doc.status} /> },
    ...extra,
    { id: 'lines', header: t.docTable.lines, cell: (doc) => doc.itemCount, numeric: true },
    {
      id: 'createdAt',
      header: t.docTable.createdAt,
      cell: (doc) => formatVnDateTime(doc.createdAt),
      className: 'whitespace-nowrap text-muted',
    },
  ]
}
