'use client'

import type { TransferDoc } from '@kimhuyhoang/shared'
import { t } from '../../../i18n/vi'
import { useTransferDoc } from '../transfer-queries'
import { DocEditorFrame } from './DocEditorFrame'
import { SettledDocEditor, SettledDocView } from './SettledDocParts'
import { TransferDocForm } from './TransferDocForm'

function ReadOnlyDoc({
  doc,
  nameOf,
}: Readonly<{ doc: TransferDoc; nameOf: (warehouseId: string) => string }>) {
  const route = t.transferDocs.route(nameOf(doc.warehouseId), nameOf(doc.toWarehouseId))
  return (
    <SettledDocView
      doc={doc}
      facts={[{ label: t.docTable.route, value: route }]}
      noteLabel={t.transferDocs.note}
      linesLabel={t.transferDocs.lines}
    />
  )
}

function Editor({ id }: Readonly<{ id: string | null }>) {
  const doc = useTransferDoc(id)
  return (
    <SettledDocEditor
      doc={doc}
      id={id}
      pickStore={t.transferDocs.pickStore}
      noWarehouse={t.transferDocs.noWarehouse}
      view={(saved, active) => (
        <ReadOnlyDoc
          doc={saved}
          nameOf={(warehouseId) => active.find((w) => w.id === warehouseId)?.name ?? warehouseId}
        />
      )}
      form={({ usable, active }) => <TransferDocForm sources={usable} targets={active} />}
    />
  )
}

/** Trang `/inventory-docs/transfer/?id=…`. */
export function TransferDocEditor() {
  return (
    <DocEditorFrame title={t.transferDocs.title} backToList={t.transferDocs.backToList}>
      {(id) => <Editor id={id} />}
    </DocEditorFrame>
  )
}
