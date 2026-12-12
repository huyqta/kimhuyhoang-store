'use client'

import { formatMoney, formatQuantity, formatVnDateTime, type ImportDoc } from '@kimhuyhoang/shared'
import {
  DocumentActionBar,
  DocumentBody,
  DocumentEditor,
  DocumentFacts,
  DocumentHeader,
  LineGrid,
  LineRow,
  LineValue,
} from '../../../components/layout/document-editor'
import { LoadError } from '../../../components/ui/load-error'
import { Loading } from '../../../components/ui/loading'
import { StatusBadge } from '../../../components/ui/status-badge'
import { t } from '../../../i18n/vi'
import { formatTotal } from '../format-total'
import { useImportDoc } from '../queries'
import { useDocEditorData } from '../use-usable-warehouses'
import { CancelDocButton } from './CancelDocButton'
import { CancellationInfo } from './CancellationInfo'
import { DocEditorFrame } from './DocEditorFrame'
import { ImportDocForm } from './ImportDocForm'

function ReadOnlyDoc({ doc }: Readonly<{ doc: ImportDoc }>) {
  return (
    <DocumentEditor>
      <DocumentHeader>
        <DocumentFacts
          facts={[
            { label: t.docTable.docNo, value: doc.docNo },
            { label: t.table.status, value: <StatusBadge status={doc.status} /> },
            { label: t.importDocs.reason, value: t.importDocs.reasons[doc.reason] },
            { label: t.docTable.createdAt, value: formatVnDateTime(doc.createdAt) },
            { label: t.importDocs.supplier, value: doc.supplierName },
            { label: t.importDocs.note, value: doc.note },
          ]}
        />
        <CancellationInfo cancellation={doc.cancellation} />
      </DocumentHeader>
      <DocumentBody title={t.importDocs.lines}>
        <LineGrid
          label={t.importDocs.lines}
          columns={[t.importDocs.quantity, t.importDocs.unitPrice, t.documentEditor.amount]}
        >
          {doc.items.map((item) => (
            <LineRow key={item.productId} name={item.productName} detail={item.productCode}>
              <LineValue
                label={t.importDocs.quantity}
                value={`${formatQuantity(item.quantity)} ${item.unit}`}
              />
              <LineValue label={t.importDocs.unitPrice} value={formatMoney(item.unitPrice)} />
              <LineValue label={t.documentEditor.amount} value={formatTotal([item])} />
            </LineRow>
          ))}
        </LineGrid>
      </DocumentBody>
      <DocumentActionBar totals={[{ label: t.documentEditor.total, value: formatTotal(doc.items) }]}>
        <CancelDocButton id={doc.id} status={doc.status} />
      </DocumentActionBar>
    </DocumentEditor>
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
