'use client'

import type { ImportDocList as ImportDocPage, ImportDocQuery } from '@kimhuyhoang/shared'
import { FileSpreadsheet, Plus } from 'lucide-react'
import Link from 'next/link'
import { useMemo, useState } from 'react'
import { DataTable } from '../../../components/layout/data-table'
import { buttonClass } from '../../../components/ui/button'
import { MoreResults } from '../../../components/ui/more-results'
import { SelectField } from '../../../components/ui/select-field'
import { t } from '../../../i18n/vi'
import { useImportDocs } from '../queries'
import { docColumns } from './DocColumns'

type StatusFilter = NonNullable<ImportDocQuery['status']> | 'ALL'

const STATUS_FILTERS: StatusFilter[] = ['ALL', 'DRAFT', 'DONE', 'CANCELLED']

type ImportDocItem = ImportDocPage['items'][number]

const COLUMNS = docColumns<ImportDocItem>({
  hrefOf: (doc) => `/inventory-docs/import/?id=${doc.id}`,
  openLabel: t.importDocs.open,
  extra: [
    { id: 'reason', header: t.docTable.reason, cell: (doc) => t.importDocs.reasons[doc.reason] },
    { id: 'supplier', header: t.importDocs.supplier, cell: (doc) => doc.supplierName },
  ],
})

/** F3: danh sách phiếu nhập của cửa hàng đang làm việc; chỉ Admin vào được màn này. */
export function ImportDocList() {
  const [filter, setFilter] = useState<StatusFilter>('ALL')
  const query = useImportDocs(filter === 'ALL' ? undefined : filter)
  const { data, error, refetch } = query
  const rows = useMemo(() => data?.pages.flatMap((page) => page.items), [data])

  return (
    <DataTable
      storageKey="import-docs"
      title={t.importDocs.title}
      label={t.importDocs.title}
      columns={COLUMNS}
      rows={rows}
      getRowId={(doc) => doc.id}
      error={error}
      onRetry={() => void refetch()}
      emptyText={t.importDocs.empty}
      toolbar={
        <>
          <SelectField
            label={t.importDocs.statusFilter}
            value={filter}
            onChange={(event) => {
              setFilter(event.target.value as StatusFilter)
            }}
          >
            {STATUS_FILTERS.map((status) => (
              <option key={status} value={status}>
                {t.importDocs.statuses[status]}
              </option>
            ))}
          </SelectField>
          <Link href="/inventory-docs/opening-stock/" className={buttonClass('outline')}>
            <FileSpreadsheet aria-hidden className="size-4" />
            {t.importDocs.openingStock}
          </Link>
          <Link href="/inventory-docs/import/" className={buttonClass()}>
            <Plus aria-hidden className="size-4" />
            {t.importDocs.add}
          </Link>
        </>
      }
      footer={
        query.hasNextPage || query.error ? <MoreResults query={query} label={t.importDocs.more} /> : null
      }
    />
  )
}
