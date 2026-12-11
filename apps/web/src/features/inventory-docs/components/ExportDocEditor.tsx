'use client'

import { type ExportDoc, formatVnDateTime } from '@kimhuyhoang/shared'
import { t } from '../../../i18n/vi'
import { useExportDoc } from '../export-queries'
import { CancelDocButton } from './CancelDocButton'
import { CancellationInfo } from './CancellationInfo'
import { DocEditorFrame } from './DocEditorFrame'
import { ExportDocForm } from './ExportDocForm'
import { ReadOnlyLines, SettledDocEditor } from './SettledDocParts'

function ReadOnlyDoc({ doc }: Readonly<{ doc: ExportDoc }>) {
  return (
    <div className="flex max-w-2xl flex-col gap-3">
      <p className="text-sm">
        {doc.docNo} · {t.exportDocs.statuses[doc.status]} · {t.exportDocs.reasons[doc.reason]} ·{' '}
        {formatVnDateTime(doc.createdAt)}
      </p>
      {doc.note && <p>{`${t.exportDocs.note}: ${doc.note}`}</p>}
      <ReadOnlyLines label={t.exportDocs.lines} items={doc.items} />
      <CancellationInfo cancellation={doc.cancellation} />
      <CancelDocButton id={doc.id} status={doc.status} />
    </div>
  )
}

function Editor({ id }: Readonly<{ id: string | null }>) {
  const doc = useExportDoc(id)
  return (
    <SettledDocEditor
      doc={doc}
      id={id}
      pickStore={t.exportDocs.pickStore}
      noWarehouse={t.exportDocs.noWarehouse}
      view={(saved) => <ReadOnlyDoc doc={saved} />}
      form={({ usable }) => <ExportDocForm warehouses={usable} />}
    />
  )
}

/** Trang `/inventory-docs/export/?id=…`. */
export function ExportDocEditor() {
  return (
    <DocEditorFrame title={t.exportDocs.title} backToList={t.exportDocs.backToList}>
      {(id) => <Editor id={id} />}
    </DocEditorFrame>
  )
}
