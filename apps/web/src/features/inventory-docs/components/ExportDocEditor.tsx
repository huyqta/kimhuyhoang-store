'use client'

import { type ExportDoc, formatQuantity, formatVnDateTime } from '@kimhuyhoang/shared'
import { LoadError } from '../../../components/ui/load-error'
import { Loading } from '../../../components/ui/loading'
import { t } from '../../../i18n/vi'
import { useExportDoc } from '../export-queries'
import { useDocEditorData } from '../use-usable-warehouses'
import { DocEditorFrame } from './DocEditorFrame'
import { ExportDocForm } from './ExportDocForm'

function ReadOnlyDoc({ doc }: Readonly<{ doc: ExportDoc }>) {
  return (
    <div className="flex max-w-2xl flex-col gap-3">
      <p className="text-sm">
        {doc.docNo} · {t.exportDocs.statuses[doc.status]} · {t.exportDocs.reasons[doc.reason]} ·{' '}
        {formatVnDateTime(doc.createdAt)}
      </p>
      {doc.note && <p>{`${t.exportDocs.note}: ${doc.note}`}</p>}
      <ul aria-label={t.exportDocs.lines} className="divide-y divide-ink/10 border-y border-ink/10">
        {doc.items.map((item) => (
          <li key={item.productId} className="flex flex-wrap items-baseline gap-x-4 py-2">
            <span className="font-medium">{item.productName}</span>
            <span className="text-sm">{`${formatQuantity(item.quantity)} ${item.unit}`}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

function Editor({ id }: Readonly<{ id: string | null }>) {
  const doc = useExportDoc(id)
  const { error, ready, storeId, usable, retry } = useDocEditorData(doc, id)

  if (error) return <LoadError error={error} onRetry={retry} />
  if (!ready) return <Loading />
  if (doc.data) return <ReadOnlyDoc doc={doc.data} />
  if (!storeId) return <p>{t.exportDocs.pickStore}</p>
  if (usable.length === 0) return <p>{t.exportDocs.noWarehouse}</p>
  return <ExportDocForm warehouses={usable} />
}

/** Trang `/inventory-docs/export/?id=…`. */
export function ExportDocEditor() {
  return (
    <DocEditorFrame title={t.exportDocs.title} backToList={t.exportDocs.backToList}>
      {(id) => <Editor id={id} />}
    </DocEditorFrame>
  )
}
