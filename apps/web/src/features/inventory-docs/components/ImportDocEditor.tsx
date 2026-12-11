'use client'

import { formatMoney, formatQuantity, formatVnDateTime, type ImportDoc } from '@kimhuyhoang/shared'
import { LoadError } from '../../../components/ui/load-error'
import { Loading } from '../../../components/ui/loading'
import { t } from '../../../i18n/vi'
import { useImportDoc } from '../queries'
import { useDocEditorData } from '../use-usable-warehouses'
import { CancelDocButton } from './CancelDocButton'
import { CancellationInfo } from './CancellationInfo'
import { DocEditorFrame } from './DocEditorFrame'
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
      <ul aria-label={t.importDocs.lines} className="divide-y divide-line border-y border-line">
        {doc.items.map((item) => (
          <li key={item.productId} className="flex flex-wrap items-baseline gap-x-4 py-2">
            <span className="font-medium">{item.productName}</span>
            <span className="text-sm tabular-nums">{`${formatQuantity(item.quantity)} ${item.unit}`}</span>
            <span className="text-sm text-muted tabular-nums">{formatMoney(item.unitPrice)}</span>
          </li>
        ))}
      </ul>
      <CancellationInfo cancellation={doc.cancellation} />
      <CancelDocButton id={doc.id} status={doc.status} />
    </div>
  )
}

function Editor({ id }: Readonly<{ id: string | null }>) {
  const doc = useImportDoc(id)
  const { error, ready, storeId, usable, retry } = useDocEditorData(doc, id)

  if (error) return <LoadError error={error} onRetry={retry} />
  if (!ready) return <Loading />
  if (!storeId) return <p>{t.importDocs.pickStore}</p>
  if (doc.data && doc.data.status !== 'DRAFT') return <ReadOnlyDoc doc={doc.data} />
  if (usable.length === 0) return <p>{t.importDocs.noWarehouse}</p>
  return <ImportDocForm warehouses={usable} {...(doc.data && { draft: doc.data })} />
}

/** Trang `/inventory-docs/import/?id=…`. */
export function ImportDocEditor() {
  return (
    <DocEditorFrame title={t.importDocs.title} backToList={t.importDocs.backToList}>
      {(id) => <Editor id={id} />}
    </DocEditorFrame>
  )
}
