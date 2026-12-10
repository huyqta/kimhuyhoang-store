'use client'

import type { ImportDocList as ImportDocPage } from '@kimhuyhoang/shared'
import { FileSpreadsheet, Plus } from 'lucide-react'
import Link from 'next/link'
import { buttonClass } from '../../../components/ui/button'
import { SelectField } from '../../../components/ui/select-field'
import { t } from '../../../i18n/vi'
import { useImportDocs } from '../queries'
import { useDocList } from '../use-doc-list'
import { docColumns } from './DocColumns'
import { DocTable } from './DocTable'

const STATUSES = ['DRAFT', 'DONE', 'CANCELLED'] as const

type ImportDocItem = ImportDocPage['items'][number]

const COLUMNS = docColumns<ImportDocItem>({
  hrefOf: (doc) => `/inventory-docs/import/?id=${doc.id}`,
  openLabel: t.importDocs.open,
  extra: [
    { id: 'reason', header: t.docTable.reason, cell: (doc) => t.importDocs.reasons[doc.reason] },
    { id: 'supplier', header: t.importDocs.supplier, cell: (doc) => doc.supplierName },
  ],
})

/** F3: danh sách phiếu nhập của cửa hàng đang làm việc; chỉ Admin vào được màn này. */
export function ImportDocList() {
  const list = useDocList('import-docs', 'in_')
  const status = STATUSES.find((value) => value === list.filter('status'))
  const query = useImportDocs({ ...list.params, ...(status && { status }) })

  return (
    <DocTable
      list={list}
      query={query}
      title={t.importDocs.title}
      label={t.importDocs.title}
      columns={COLUMNS}
      emptyText={t.importDocs.empty}
      filtered={status !== undefined}
      toolbar={
        <>
          <SelectField
            label={t.importDocs.statusFilter}
            value={status ?? 'ALL'}
            onChange={(event) => {
              list.setFilter({ status: STATUSES.find((value) => value === event.target.value) })
            }}
          >
            {(['ALL', ...STATUSES] as const).map((value) => (
              <option key={value} value={value}>
                {t.importDocs.statuses[value]}
              </option>
            ))}
          </SelectField>
          <Link href="/inventory-docs/opening-stock/" className={buttonClass('outline')}>
            <FileSpreadsheet aria-hidden className="size-4" />
            {t.importDocs.openingStock}
          </Link>
          <Link href="/inventory-docs/import/" className={buttonClass()}>
            <Plus aria-hidden className="size-4" />
            {t.importDocs.add}
          </Link>
        </>
      }
    />
  )
}
