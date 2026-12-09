'use client'

import Link from 'next/link'
import { Button } from '../../../components/ui/button'
import { LoadError } from '../../../components/ui/load-error'
import { Loading } from '../../../components/ui/loading'
import { t } from '../../../i18n/vi'
import { useExportDocs } from '../export-queries'
import { DocRow } from './DocRow'

function Results() {
  const { data, error, refetch, hasNextPage, fetchNextPage, isFetchingNextPage } = useExportDocs()

  if (!data) return error ? <LoadError error={error} onRetry={() => void refetch()} /> : <Loading />
  const docs = data.pages.flatMap((page) => page.items)
  if (docs.length === 0) return <p className="text-ink/70">{t.exportDocs.empty}</p>

  return (
    <>
      <ul aria-label={t.exportDocs.title} className="w-full divide-y divide-ink/10 border-y border-ink/10">
        {docs.map((doc) => (
          <DocRow
            key={doc.id}
            href={`/inventory-docs/export/?id=${doc.id}`}
            label={t.exportDocs.open(doc.docNo)}
            docNo={doc.docNo}
            status={t.exportDocs.statuses[doc.status]}
            summary={`${t.exportDocs.reasons[doc.reason]} · ${t.exportDocs.lineCount(doc.itemCount)}`}
            createdAt={doc.createdAt}
          />
        ))}
      </ul>
      {hasNextPage && (
        <Button variant="outline" disabled={isFetchingNextPage} onClick={() => void fetchNextPage()}>
          {isFetchingNextPage ? t.common.loading : t.exportDocs.more}
        </Button>
      )}
    </>
  )
}

/** F4: danh sách phiếu xuất của cửa hàng đang làm việc; chỉ Admin vào được màn này. */
export function ExportDocList() {
  return (
    <section className="flex max-w-2xl flex-col items-start gap-3">
      <h2 className="text-xl font-semibold">{t.exportDocs.title}</h2>
      <Link
        href="/inventory-docs/export/"
        className="inline-flex min-h-11 items-center rounded-md bg-accent px-4 text-sm font-medium text-white"
      >
        {t.exportDocs.add}
      </Link>
      <Results />
    </section>
  )
}
