'use client'

import Link from 'next/link'
import { LoadError } from '../../../components/ui/load-error'
import { Loading } from '../../../components/ui/loading'
import { t } from '../../../i18n/vi'
import { useWarehouses } from '../../stores/queries'
import { useTransferDocs } from '../transfer-queries'
import { DocRow } from './DocRow'
import { MoreButton } from './SettledDocParts'

function Results() {
  const { data, error, refetch, hasNextPage, fetchNextPage, isFetchingNextPage } = useTransferDocs()
  const warehouses = useWarehouses()
  const nameOf = (id: string) => warehouses.data?.find((w) => w.id === id)?.name ?? id

  if (!data) return error ? <LoadError error={error} onRetry={() => void refetch()} /> : <Loading />
  const docs = data.pages.flatMap((page) => page.items)
  if (docs.length === 0) return <p className="text-ink/70">{t.transferDocs.empty}</p>

  return (
    <>
      <ul aria-label={t.transferDocs.title} className="w-full divide-y divide-ink/10 border-y border-ink/10">
        {docs.map((doc) => (
          <DocRow
            key={doc.id}
            href={`/inventory-docs/transfer/?id=${doc.id}`}
            label={t.transferDocs.open(doc.docNo)}
            docNo={doc.docNo}
            status={t.transferDocs.statuses[doc.status]}
            summary={`${t.transferDocs.route(nameOf(doc.warehouseId), nameOf(doc.toWarehouseId))} · ${t.transferDocs.lineCount(doc.itemCount)}`}
            createdAt={doc.createdAt}
          />
        ))}
      </ul>
      <MoreButton
        show={hasNextPage}
        loading={isFetchingNextPage}
        label={t.transferDocs.more}
        onClick={() => void fetchNextPage()}
      />
    </>
  )
}

/** F4, R7: danh sách phiếu chuyển kho của cửa hàng đang làm việc; chỉ Admin vào được màn này. */
export function TransferDocList() {
  return (
    <section className="flex max-w-2xl flex-col items-start gap-3">
      <h2 className="text-xl font-semibold">{t.transferDocs.title}</h2>
      <Link
        href="/inventory-docs/transfer/"
        className="inline-flex min-h-11 items-center rounded-md bg-accent px-4 text-sm font-medium text-white"
      >
        {t.transferDocs.add}
      </Link>
      <Results />
    </section>
  )
}
