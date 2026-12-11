'use client'

import type { ExportDoc } from '@kimhuyhoang/shared'
import { t } from '../../../i18n/vi'
import { useExportDoc } from '../export-queries'
import { DocEditorFrame } from './DocEditorFrame'
import { ExportDocForm } from './ExportDocForm'
import { SettledDocEditor, SettledDocView } from './SettledDocParts'

function ReadOnlyDoc({ doc }: Readonly<{ doc: ExportDoc }>) {
  return (
    <SettledDocView
      doc={doc}
      facts={[{ label: t.exportDocs.reason, value: t.exportDocs.reasons[doc.reason] }]}
      noteLabel={t.exportDocs.note}
      linesLabel={t.exportDocs.lines}
    />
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
