'use client'

import type { ExportDocList as ExportDocPage } from '@kimhuyhoang/shared'
import { Plus } from 'lucide-react'
import Link from 'next/link'
import { buttonClass } from '../../../components/ui/button'
import { t } from '../../../i18n/vi'
import { useExportDocs } from '../export-queries'
import { useDocList } from '../use-doc-list'
import { docColumns } from './DocColumns'
import { DocTable } from './DocTable'

type ExportDocItem = ExportDocPage['items'][number]

const COLUMNS = docColumns<ExportDocItem>({
  hrefOf: (doc) => `/inventory-docs/export/?id=${doc.id}`,
  openLabel: t.exportDocs.open,
  extra: [{ id: 'reason', header: t.docTable.reason, cell: (doc) => t.exportDocs.reasons[doc.reason] }],
})

/** F4: danh sách phiếu xuất của cửa hàng đang làm việc; chỉ Admin vào được màn này. */
export function ExportDocList() {
  const list = useDocList('export-docs', 'out_')
  const query = useExportDocs(list.params)

  return (
    <DocTable
      list={list}
      query={query}
      title={t.exportDocs.title}
      label={t.exportDocs.title}
      columns={COLUMNS}
      emptyText={t.exportDocs.empty}
      toolbar={
        <Link href="/inventory-docs/export/" className={buttonClass()}>
          <Plus aria-hidden className="size-4" />
          {t.exportDocs.add}
        </Link>
      }
    />
  )
}
