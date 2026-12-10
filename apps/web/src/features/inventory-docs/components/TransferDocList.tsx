'use client'

import type { TransferDocList as TransferDocPage } from '@kimhuyhoang/shared'
import { Plus } from 'lucide-react'
import Link from 'next/link'
import { useMemo } from 'react'
import { DataTable } from '../../../components/layout/data-table'
import { buttonClass } from '../../../components/ui/button'
import { MoreResults } from '../../../components/ui/more-results'
import { t } from '../../../i18n/vi'
import { useWarehouses } from '../../stores/queries'
import { useTransferDocs } from '../transfer-queries'
import { docColumns } from './DocColumns'

type TransferDocItem = TransferDocPage['items'][number]

/** F4, R7: danh sách phiếu chuyển kho của cửa hàng đang làm việc; chỉ Admin vào được màn này. */
export function TransferDocList() {
  const query = useTransferDocs()
  const { data, error, refetch } = query
  const warehouses = useWarehouses().data
  const rows = useMemo(() => data?.pages.flatMap((page) => page.items), [data])
  const columns = useMemo(() => {
    const nameOf = (id: string) => warehouses?.find((w) => w.id === id)?.name ?? id
    return docColumns<TransferDocItem>({
      hrefOf: (doc) => `/inventory-docs/transfer/?id=${doc.id}`,
      openLabel: t.transferDocs.open,
      extra: [
        {
          id: 'route',
          header: t.docTable.route,
          cell: (doc) => t.transferDocs.route(nameOf(doc.warehouseId), nameOf(doc.toWarehouseId)),
        },
      ],
    })
  }, [warehouses])

  return (
    <DataTable
      storageKey="transfer-docs"
      title={t.transferDocs.title}
      label={t.transferDocs.title}
      columns={columns}
      rows={rows}
      getRowId={(doc) => doc.id}
      error={error}
      onRetry={() => void refetch()}
      emptyText={t.transferDocs.empty}
      toolbar={
        <Link href="/inventory-docs/transfer/" className={buttonClass()}>
          <Plus aria-hidden className="size-4" />
          {t.transferDocs.add}
        </Link>
      }
      footer={
        query.hasNextPage || query.error ? <MoreResults query={query} label={t.transferDocs.more} /> : null
      }
    />
  )
}
