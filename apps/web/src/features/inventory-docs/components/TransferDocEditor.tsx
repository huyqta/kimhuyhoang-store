'use client'

import { formatVnDateTime, type TransferDoc } from '@kimhuyhoang/shared'
import { t } from '../../../i18n/vi'
import { useTransferDoc } from '../transfer-queries'
import { CancelDocButton } from './CancelDocButton'
import { CancellationInfo } from './CancellationInfo'
import { DocEditorFrame } from './DocEditorFrame'
import { ReadOnlyLines, SettledDocEditor } from './SettledDocParts'
import { TransferDocForm } from './TransferDocForm'

function ReadOnlyDoc({
  doc,
  nameOf,
}: Readonly<{ doc: TransferDoc; nameOf: (warehouseId: string) => string }>) {
  return (
    <div className="flex max-w-2xl flex-col gap-3">
      <p className="text-sm">
        {doc.docNo} · {t.transferDocs.statuses[doc.status]} ·{' '}
        {t.transferDocs.route(nameOf(doc.warehouseId), nameOf(doc.toWarehouseId))} ·{' '}
        {formatVnDateTime(doc.createdAt)}
      </p>
      {doc.note && <p>{`${t.transferDocs.note}: ${doc.note}`}</p>}
      <ReadOnlyLines label={t.transferDocs.lines} items={doc.items} />
      <CancellationInfo cancellation={doc.cancellation} />
      <CancelDocButton id={doc.id} status={doc.status} />
    </div>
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
