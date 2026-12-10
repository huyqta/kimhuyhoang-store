'use client'

import type { ExportDocList as ExportDocPage } from '@kimhuyhoang/shared'
import { Plus } from 'lucide-react'
import Link from 'next/link'
import { useMemo } from 'react'
import { DataTable } from '../../../components/layout/data-table'
import { buttonClass } from '../../../components/ui/button'
import { MoreResults } from '../../../components/ui/more-results'
import { t } from '../../../i18n/vi'
import { useExportDocs } from '../export-queries'
import { docColumns } from './DocColumns'

type ExportDocItem = ExportDocPage['items'][number]

const COLUMNS = docColumns<ExportDocItem>({
  hrefOf: (doc) => `/inventory-docs/export/?id=${doc.id}`,
  openLabel: t.exportDocs.open,
  extra: [{ id: 'reason', header: t.docTable.reason, cell: (doc) => t.exportDocs.reasons[doc.reason] }],
})

/** F4: danh sách phiếu xuất của cửa hàng đang làm việc; chỉ Admin vào được màn này. */
export function ExportDocList() {
  const query = useExportDocs()
  const { data, error, refetch } = query
  const rows = useMemo(() => data?.pages.flatMap((page) => page.items), [data])

  return (
    <DataTable
      storageKey="export-docs"
      title={t.exportDocs.title}
      label={t.exportDocs.title}
      columns={COLUMNS}
      rows={rows}
      getRowId={(doc) => doc.id}
      error={error}
      onRetry={() => void refetch()}
      emptyText={t.exportDocs.empty}
      toolbar={
        <Link href="/inventory-docs/export/" className={buttonClass()}>
          <Plus aria-hidden className="size-4" />
          {t.exportDocs.add}
        </Link>
      }
      footer={
        query.hasNextPage || query.error ? <MoreResults query={query} label={t.exportDocs.more} /> : null
      }
    />
  )
}
