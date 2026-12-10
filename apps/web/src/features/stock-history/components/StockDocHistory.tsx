'use client'

import type { StockDocList } from '@kimhuyhoang/shared'
import { Suspense, useCallback, useMemo } from 'react'
import { PageHeader } from '../../../components/layout/page-header'
import { Loading } from '../../../components/ui/loading'
import { SelectField } from '../../../components/ui/select-field'
import { t } from '../../../i18n/vi'
import { docColumns } from '../../inventory-docs/components/DocColumns'
import { DocTable } from '../../inventory-docs/components/DocTable'
import { type DocList, useDocList } from '../../inventory-docs/use-doc-list'
import { useStoreChoices, useWarehouses } from '../../stores/queries'
import { useStockDocs } from '../queries'

type Doc = StockDocList['items'][number]

const TYPES = ['IMPORT', 'EXPORT', 'TRANSFER'] as const
const STATUSES = ['DRAFT', 'DONE', 'CANCELLED'] as const

const detailPath = { IMPORT: 'import', EXPORT: 'export', TRANSFER: 'transfer' } as const

interface Filters {
  warehouseId: string | undefined
  type: (typeof TYPES)[number] | undefined
  status: (typeof STATUSES)[number] | undefined
}

function FilterFields({
  list,
  value,
  warehouses,
}: Readonly<{ list: DocList; value: Filters; warehouses: { id: string; name: string }[] }>) {
  return (
    <>
      <SelectField
        label={t.stockHistory.warehouse}
        value={value.warehouseId ?? ''}
        onChange={(event) => {
          list.setFilter({ warehouseId: event.target.value || undefined })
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
          list.setFilter({ type: event.target.value || undefined })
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
          list.setFilter({ status: event.target.value || undefined })
        }}
      >
        <option value="">{t.stockHistory.allStatuses}</option>
        {STATUSES.map((status) => (
          <option key={status} value={status}>
            {t.stockHistory.statuses[status]}
          </option>
        ))}
      </SelectField>
    </>
  )
}

function placeOf(doc: Doc, nameOf: (id: string) => string) {
  return doc.type === 'TRANSFER' && doc.toWarehouseId
    ? t.stockHistory.transfer(nameOf(doc.warehouseId), nameOf(doc.toWarehouseId))
    : nameOf(doc.warehouseId)
}

function Results({
  nameOf,
  warehouses,
}: Readonly<{ nameOf: (id: string) => string; warehouses: { id: string; name: string }[] | undefined }>) {
  const list = useDocList('stock-docs')
  const wantedWarehouse = list.filter('warehouseId')
  const filters: Filters = {
    // Link cũ hoặc vừa đổi cửa hàng: bỏ qua kho không thuộc danh sách, nếu không ô chọn hiện "Mọi kho"
    // mà kết quả vẫn bị lọc.
    warehouseId:
      warehouses === undefined || warehouses.some((w) => w.id === wantedWarehouse)
        ? wantedWarehouse
        : undefined,
    type: TYPES.find((type) => type === list.filter('type')),
    status: STATUSES.find((status) => status === list.filter('status')),
  }
  const query = useStockDocs({ ...list.params, ...filters })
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
    <DocTable
      list={list}
      query={query}
      label={t.stockHistory.title}
      columns={columns}
      emptyText={t.stockHistory.empty}
      filtered={Object.values(filters).some(Boolean)}
      toolbar={<FilterFields list={list} value={filters} warehouses={warehouses ?? []} />}
    />
  )
}

/** F6: lịch sử phiếu nhập / xuất / chuyển của cửa hàng đang làm việc; chỉ Admin vào được màn này. */
export function StockDocHistory() {
  const choices = useStoreChoices()
  const warehouses = useWarehouses()
  const storeId = choices.data?.currentStoreId ?? null
  const visible =
    storeId === null ? undefined : warehouses.data?.filter((w) => w.storeId === null || w.storeId === storeId)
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
      {/* Static export: component đọc query string phải nằm trong Suspense. */}
      <Suspense fallback={<Loading />}>
        <Results nameOf={nameOf} warehouses={visible} />
      </Suspense>
    </>
  )
}
