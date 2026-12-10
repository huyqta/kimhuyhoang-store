'use client'

import type { StockDocList } from '@kimhuyhoang/shared'
import { type ReactNode, useCallback, useMemo, useState } from 'react'
import { DataTable } from '../../../components/layout/data-table'
import { PageHeader } from '../../../components/layout/page-header'
import { MoreResults } from '../../../components/ui/more-results'
import { SelectField } from '../../../components/ui/select-field'
import { TextField } from '../../../components/ui/text-field'
import { t } from '../../../i18n/vi'
import { docColumns } from '../../inventory-docs/components/DocColumns'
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
      className="grid w-full grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5"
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

function placeOf(doc: Doc, nameOf: (id: string) => string) {
  return doc.type === 'TRANSFER' && doc.toWarehouseId
    ? t.stockHistory.transfer(nameOf(doc.warehouseId), nameOf(doc.toWarehouseId))
    : nameOf(doc.warehouseId)
}

function Results({
  filters,
  nameOf,
  toolbar,
}: Readonly<{ filters: StockDocFilters; nameOf: (id: string) => string; toolbar: ReactNode }>) {
  const query = useStockDocs(filters)
  const { data, error, refetch } = query
  const rows = useMemo(() => data?.pages.flatMap((page) => page.items), [data])
  const columns = useMemo(
    () =>
      docColumns<Doc>({
        hrefOf: (doc) => `/inventory-docs/${detailPath[doc.type]}/?id=${doc.id}`,
        openLabel: t.stockHistory.open,
        extra: [
          { id: 'type', header: t.stockHistory.type, cell: (doc) => t.stockHistory.types[doc.type] },
          { id: 'warehouse', header: t.stockHistory.warehouse, cell: (doc) => placeOf(doc, nameOf) },
        ],
      }),
    [nameOf],
  )

  return (
    <DataTable
      storageKey="stock-docs"
      label={t.stockHistory.title}
      columns={columns}
      rows={rows}
      getRowId={(doc) => doc.id}
      error={error}
      onRetry={() => void refetch()}
      emptyText={t.stockHistory.empty}
      toolbar={toolbar}
      footer={
        query.hasNextPage || query.error ? <MoreResults query={query} label={t.stockHistory.more} /> : null
      }
    />
  )
}

/** F6: lịch sử phiếu nhập / xuất / chuyển của cửa hàng đang làm việc; chỉ Admin vào được màn này. */
export function StockDocHistory() {
  const [filters, setFilters] = useState<StockDocFilters>({})
  const choices = useStoreChoices()
  const warehouses = useWarehouses()
  const storeId = choices.data?.currentStoreId ?? null
  const visible = (warehouses.data ?? []).filter((w) => w.storeId === null || w.storeId === storeId)
  const nameOf = useCallback(
    (id: string) => warehouses.data?.find((w) => w.id === id)?.name ?? id,
    [warehouses.data],
  )

  return (
    <>
      <PageHeader
        title={t.stockHistory.title}
        parent={{ href: '/inventory-docs/', label: t.stockHistory.backToDocs }}
      />
      <Results
        filters={filters}
        nameOf={nameOf}
        toolbar={<Filters value={filters} onChange={setFilters} warehouses={visible} />}
      />
    </>
  )
}
