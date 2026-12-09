'use client'

import { formatMoney, formatQuantity, formatVnDateTime, type ImportDoc } from '@kimhuyhoang/shared'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { Suspense } from 'react'
import { LoadError } from '../../../components/ui/load-error'
import { Loading } from '../../../components/ui/loading'
import { t } from '../../../i18n/vi'
import { useStoreChoices, useWarehouses } from '../../stores/queries'
import { useImportDoc } from '../queries'
import { ImportDocForm } from './ImportDocForm'

function ReadOnlyDoc({ doc }: Readonly<{ doc: ImportDoc }>) {
  return (
    <div className="flex max-w-2xl flex-col gap-3">
      <p className="text-sm">
        {t.importDocs.statuses[doc.status]} · {t.importDocs.reasons[doc.reason]} ·{' '}
        {formatVnDateTime(doc.createdAt)}
      </p>
      {doc.supplierName && <p>{`${t.importDocs.supplier}: ${doc.supplierName}`}</p>}
      {doc.note && <p>{`${t.importDocs.note}: ${doc.note}`}</p>}
      <ul aria-label={t.importDocs.lines} className="divide-y divide-ink/10 border-y border-ink/10">
        {doc.items.map((item) => (
          <li key={item.productId} className="flex flex-wrap items-baseline gap-x-4 py-2">
            <span className="font-medium">{item.productName}</span>
            <span className="text-sm">{`${formatQuantity(item.quantity)} ${item.unit}`}</span>
            <span className="text-sm text-ink/70">{formatMoney(item.unitPrice)}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

function Editor({ id }: Readonly<{ id: string | null }>) {
  const doc = useImportDoc(id)
  const choices = useStoreChoices()
  const warehouses = useWarehouses()

  const failed = doc.error ?? choices.error ?? warehouses.error
  if (failed) {
    return (
      <LoadError
        error={failed}
        onRetry={() => {
          void doc.refetch()
          void choices.refetch()
          void warehouses.refetch()
        }}
      />
    )
  }
  if (!choices.data || !warehouses.data || (id !== null && !doc.data)) return <Loading />
  const storeId = choices.data.currentStoreId
  if (!storeId) return <p>{t.importDocs.pickStore}</p>
  // Kho của cửa hàng đang làm việc và kho tổng; kho đã ngừng không nhận hàng.
  const usable = warehouses.data.filter((w) => w.isActive && (w.storeId === null || w.storeId === storeId))
  if (doc.data && doc.data.status !== 'DRAFT') return <ReadOnlyDoc doc={doc.data} />
  if (usable.length === 0) return <p>{t.importDocs.noWarehouse}</p>
  return <ImportDocForm warehouses={usable} {...(doc.data && { draft: doc.data })} />
}

/** Trang `/inventory-docs/import/?id=…`: không có `id` là phiếu mới (static export, không route động). */
export function ImportDocEditor() {
  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-bold tracking-tight">{t.importDocs.title}</h1>
      <Link href="/inventory-docs/" className="inline-flex min-h-11 items-center self-start underline">
        {t.importDocs.backToList}
      </Link>
      <Suspense fallback={<Loading />}>
        <EditorFromUrl />
      </Suspense>
    </div>
  )
}

function EditorFromUrl() {
  const id = useSearchParams().get('id')
  return <Editor key={id ?? 'new'} id={id} />
}
