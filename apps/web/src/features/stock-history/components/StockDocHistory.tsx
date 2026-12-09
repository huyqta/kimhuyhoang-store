'use client'

import type { StockDocList } from '@kimhuyhoang/shared'
import Link from 'next/link'
import { useState } from 'react'
import { LoadError } from '../../../components/ui/load-error'
import { Loading } from '../../../components/ui/loading'
import { SelectField } from '../../../components/ui/select-field'
import { TextField } from '../../../components/ui/text-field'
import { t } from '../../../i18n/vi'
import { DocRow } from '../../inventory-docs/components/DocRow'
import { MoreButton } from '../../inventory-docs/components/SettledDocParts'
import { useStoreChoices, useWarehouses } from '../../stores/queries'
import { type StockDocFilters, useStockDocs } from '../queries'

type Doc = StockDocList['items'][number]

const TYPES = ['IMPORT', 'EXPORT', 'TRANSFER'] as const
const STATUSES = ['DRAFT', 'DONE', 'CANCELLED'] as const

const detailPath = { IMPORT: 'import', EXPORT: 'export', TRANSFER: 'transfer' } as const

function Filters({
  value,
  onChange,
  warehouses,
}: Readonly<{
  value: StockDocFilters
  onChange: (next: StockDocFilters) => void
  warehouses: { id: string; name: string }[]
}>) {
  const set = (patch: Partial<StockDocFilters>) => {
    onChange({ ...value, ...patch })
  }
  return (
    <form
      aria-label={t.stockHistory.title}
      className="grid max-w-3xl grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3"
      onSubmit={(event) => {
        event.preventDefault()
      }}
    >
      <TextField
        type="date"
        label={t.stockHistory.from}
        value={value.from ?? ''}
        onChange={(event) => {
          set({ from: event.target.value || undefined })
        }}
      />
      <TextField
        type="date"
        label={t.stockHistory.to}
        value={value.to ?? ''}
        onChange={(event) => {
          set({ to: event.target.value || undefined })
        }}
      />
      <SelectField
        label={t.stockHistory.warehouse}
        value={value.warehouseId ?? ''}
        onChange={(event) => {
          set({ warehouseId: event.target.value || undefined })
        }}
      >
        <option value="">{t.stockHistory.allWarehouses}</option>
        {warehouses.map((warehouse) => (
          <option key={warehouse.id} value={warehouse.id}>
            {warehouse.name}
          </option>
        ))}
      </SelectField>
      <SelectField
        label={t.stockHistory.type}
        value={value.type ?? ''}
        onChange={(event) => {
          set({ type: TYPES.find((type) => type === event.target.value) })
        }}
      >
        <option value="">{t.stockHistory.allTypes}</option>
        {TYPES.map((type) => (
          <option key={type} value={type}>
            {t.stockHistory.types[type]}
          </option>
        ))}
      </SelectField>
      <SelectField
        label={t.stockHistory.status}
        value={value.status ?? ''}
        onChange={(event) => {
          set({ status: STATUSES.find((status) => status === event.target.value) })
        }}
      >
        <option value="">{t.stockHistory.allStatuses}</option>
        {STATUSES.map((status) => (
          <option key={status} value={status}>
            {t.stockHistory.statuses[status]}
          </option>
        ))}
      </SelectField>
    </form>
  )
}

function summaryOf(doc: Doc, nameOf: (id: string) => string) {
  const place =
    doc.type === 'TRANSFER' && doc.toWarehouseId
      ? t.stockHistory.transfer(nameOf(doc.warehouseId), nameOf(doc.toWarehouseId))
      : nameOf(doc.warehouseId)
  return `${t.stockHistory.types[doc.type]} · ${place} · ${t.stockHistory.lineCount(doc.itemCount)}`
}

function Results({
  filters,
  nameOf,
}: Readonly<{ filters: StockDocFilters; nameOf: (id: string) => string }>) {
  const { data, error, refetch, hasNextPage, fetchNextPage, isFetchingNextPage } = useStockDocs(filters)

  if (!data) return error ? <LoadError error={error} onRetry={() => void refetch()} /> : <Loading />
  const docs = data.pages.flatMap((page) => page.items)
  if (docs.length === 0) return <p className="text-ink/70">{t.stockHistory.empty}</p>

  return (
    <>
      <ul aria-label={t.stockHistory.title} className="w-full divide-y divide-ink/10 border-y border-ink/10">
        {docs.map((doc) => (
          <DocRow
            key={doc.id}
            href={`/inventory-docs/${detailPath[doc.type]}/?id=${doc.id}`}
            label={t.stockHistory.open(doc.docNo)}
            docNo={doc.docNo}
            status={t.stockHistory.statuses[doc.status]}
            summary={summaryOf(doc, nameOf)}
            createdAt={doc.createdAt}
          />
        ))}
      </ul>
      <MoreButton
        show={hasNextPage}
        loading={isFetchingNextPage}
        label={t.stockHistory.more}
        onClick={() => void fetchNextPage()}
      />
    </>
  )
}

/** F6: lịch sử phiếu nhập / xuất / chuyển của cửa hàng đang làm việc; chỉ Admin vào được màn này. */
export function StockDocHistory() {
  const [filters, setFilters] = useState<StockDocFilters>({})
  const choices = useStoreChoices()
  const warehouses = useWarehouses()
  const storeId = choices.data?.currentStoreId ?? null
  const visible = (warehouses.data ?? []).filter((w) => w.storeId === null || w.storeId === storeId)
  const nameOf = (id: string) => warehouses.data?.find((w) => w.id === id)?.name ?? id

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-bold tracking-tight">{t.stockHistory.title}</h1>
      <Link href="/inventory-docs/" className="inline-flex min-h-11 items-center self-start underline">
        {t.stockHistory.backToDocs}
      </Link>
      <Filters value={filters} onChange={setFilters} warehouses={visible} />
      <Results filters={filters} nameOf={nameOf} />
    </div>
  )
}
