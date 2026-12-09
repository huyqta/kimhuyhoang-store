'use client'

import type { ImportDocQuery } from '@kimhuyhoang/shared'
import { formatVnDateTime } from '@kimhuyhoang/shared'
import Link from 'next/link'
import { useState } from 'react'
import { Button } from '../../../components/ui/button'
import { LoadError } from '../../../components/ui/load-error'
import { Loading } from '../../../components/ui/loading'
import { SelectField } from '../../../components/ui/select-field'
import { t } from '../../../i18n/vi'
import { useImportDocs } from '../queries'

type StatusFilter = NonNullable<ImportDocQuery['status']> | 'ALL'

const STATUS_FILTERS: StatusFilter[] = ['ALL', 'DRAFT', 'DONE', 'CANCELLED']

function Results({ status }: Readonly<{ status: ImportDocQuery['status'] }>) {
  const { data, error, refetch, hasNextPage, fetchNextPage, isFetchingNextPage } = useImportDocs(status)

  if (!data) return error ? <LoadError error={error} onRetry={() => void refetch()} /> : <Loading />
  const docs = data.pages.flatMap((page) => page.items)
  if (docs.length === 0) return <p className="text-ink/70">{t.importDocs.empty}</p>

  return (
    <>
      <ul aria-label={t.importDocs.title} className="w-full divide-y divide-ink/10 border-y border-ink/10">
        {docs.map((doc) => (
          <li key={doc.id}>
            <Link
              href={`/inventory-docs/import/?id=${doc.id}`}
              aria-label={t.importDocs.open(doc.docNo)}
              className="flex min-h-11 flex-wrap items-baseline gap-x-4 gap-y-1 py-3 hover:bg-ink/5"
            >
              <span className="font-medium">{doc.docNo}</span>
              <span className="text-sm">{t.importDocs.statuses[doc.status]}</span>
              <span className="text-sm text-ink/70">
                {t.importDocs.reasons[doc.reason]} · {t.importDocs.lineCount(doc.itemCount)}
                {doc.supplierName && ` · ${doc.supplierName}`}
              </span>
              <span className="text-sm text-ink/70">{formatVnDateTime(doc.createdAt)}</span>
            </Link>
          </li>
        ))}
      </ul>
      {hasNextPage && (
        <Button variant="outline" disabled={isFetchingNextPage} onClick={() => void fetchNextPage()}>
          {isFetchingNextPage ? t.common.loading : t.importDocs.more}
        </Button>
      )}
    </>
  )
}

/** F3: danh sách phiếu nhập của cửa hàng đang làm việc; chỉ Admin vào được màn này. */
export function ImportDocList() {
  const [filter, setFilter] = useState<StatusFilter>('ALL')
  return (
    <div className="flex max-w-2xl flex-col items-start gap-3">
      <Link
        href="/inventory-docs/import/"
        className="inline-flex min-h-11 items-center rounded-md bg-accent px-4 text-sm font-medium text-white"
      >
        {t.importDocs.add}
      </Link>
      <Link href="/inventory-docs/opening-stock/" className="inline-flex min-h-11 items-center underline">
        {t.importDocs.openingStock}
      </Link>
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
      <Results status={filter === 'ALL' ? undefined : filter} />
    </div>
  )
}
