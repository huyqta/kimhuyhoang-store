'use client'

import { formatQuantity, formatVnDateTime } from '@kimhuyhoang/shared'
import { useSearchParams } from 'next/navigation'
import { Suspense, useState } from 'react'
import { Badge } from '../../../components/ui/badge'
import { LoadError } from '../../../components/ui/load-error'
import { Loading } from '../../../components/ui/loading'
import { SelectField } from '../../../components/ui/select-field'
import { TextField } from '../../../components/ui/text-field'
import { t } from '../../../i18n/vi'
import { ProductPicker } from '../../inventory-docs/components/ProductPicker'
import { MoreButton } from '../../inventory-docs/components/SettledDocParts'
import { useStoreChoices, useWarehouses } from '../../stores/queries'
import { type StockCardFilters, useStockCard } from '../queries'
import { PageHeader } from '../../../components/layout/page-header'

interface Picked {
  id: string
  name: string
  unit: string
}

function Lines({ filters, unit }: Readonly<{ filters: StockCardFilters; unit: string }>) {
  const { data, error, refetch, hasNextPage, fetchNextPage, isFetchingNextPage } = useStockCard(filters)

  if (!data) return error ? <LoadError error={error} onRetry={() => void refetch()} /> : <Loading />
  const first = data.pages[0]
  const lines = data.pages.flatMap((page) => page.items)

  return (
    <>
      {first && (
        <p className="font-medium">{t.stockCard.current(formatQuantity(first.currentQuantity), unit)}</p>
      )}
      {lines.length === 0 ? (
        <p className="text-muted">{t.stockCard.empty}</p>
      ) : (
        <div className="overflow-x-auto">
          <table
            aria-label={t.stockCard.table}
            className="w-full min-w-[32rem] text-left text-sm tabular-nums"
          >
            <thead>
              <tr className="border-b border-line-strong">
                <th className="py-2 pr-3">{t.stockCard.time}</th>
                <th className="py-2 pr-3">{t.stockCard.doc}</th>
                <th className="py-2 pr-3 text-right">{t.stockCard.quantityIn}</th>
                <th className="py-2 pr-3 text-right">{t.stockCard.quantityOut}</th>
                <th className="py-2 text-right">{t.stockCard.after}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {lines.map((line) => (
                <tr key={line.id}>
                  <td className="py-2 pr-3">{formatVnDateTime(line.createdAt)}</td>
                  <td className="py-2 pr-3">
                    {line.docNo ?? (line.isReturn ? t.stockCard.saleReturn : t.stockCard.invoice)}
                    {line.isReversal && (
                      <Badge tone="warning" className="ml-2">
                        {t.stockCard.reversal}
                      </Badge>
                    )}
                  </td>
                  <td className="py-2 pr-3 text-right">
                    {line.quantityChange > 0 ? formatQuantity(line.quantityChange) : ''}
                  </td>
                  <td className="py-2 pr-3 text-right">
                    {line.quantityChange < 0 ? formatQuantity(-line.quantityChange) : ''}
                  </td>
                  <td className="py-2 text-right font-medium">{formatQuantity(line.quantityAfter)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <MoreButton
        show={hasNextPage}
        loading={isFetchingNextPage}
        label={t.stockCard.more}
        onClick={() => void fetchNextPage()}
      />
    </>
  )
}

function Card({ initial }: Readonly<{ initial: Picked | null }>) {
  const [product, setProduct] = useState(initial)
  const [warehouseId, setWarehouseId] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const choices = useStoreChoices()
  const warehouses = useWarehouses()
  const storeId = choices.data?.currentStoreId ?? null
  const visible = (warehouses.data ?? []).filter((w) => w.storeId === null || w.storeId === storeId)
  // Một kho thì chọn sẵn: đa số cửa hàng chỉ có một kho.
  const chosen = warehouseId || (visible.length === 1 ? (visible[0]?.id ?? '') : '')

  if (!product) {
    return (
      <div className="flex max-w-2xl flex-col gap-2">
        <p>{t.stockCard.pickProduct}</p>
        <ProductPicker onPick={setProduct} />
      </div>
    )
  }
  const filters: StockCardFilters | null = chosen
    ? { productId: product.id, warehouseId: chosen, ...(from && { from }), ...(to && { to }) }
    : null

  return (
    <div className="flex max-w-3xl flex-col gap-4">
      <p>
        <span className="text-sm text-muted">{t.stockCard.product}: </span>
        <span className="font-medium">{product.name}</span>{' '}
        <button
          type="button"
          className="inline-flex min-h-11 items-center underline"
          onClick={() => {
            setProduct(null)
          }}
        >
          {t.stockCard.changeProduct}
        </button>
      </p>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <SelectField
          label={t.stockCard.warehouse}
          value={chosen}
          onChange={(event) => {
            setWarehouseId(event.target.value)
          }}
        >
          <option value="">{t.stockCard.pickWarehouse}</option>
          {visible.map((warehouse) => (
            <option key={warehouse.id} value={warehouse.id}>
              {warehouse.name}
            </option>
          ))}
        </SelectField>
        <TextField
          type="date"
          label={t.stockCard.from}
          value={from}
          onChange={(event) => {
            setFrom(event.target.value)
          }}
        />
        <TextField
          type="date"
          label={t.stockCard.to}
          value={to}
          onChange={(event) => {
            setTo(event.target.value)
          }}
        />
      </div>
      {filters ? (
        <Lines key={`${filters.productId}/${filters.warehouseId}`} filters={filters} unit={product.unit} />
      ) : (
        <p className="text-muted">
          {visible.length === 0 && warehouses.data ? t.stockCard.noWarehouse : t.stockCard.pickWarehouseHint}
        </p>
      )}
    </div>
  )
}

function FromUrl() {
  const params = useSearchParams()
  const id = params.get('productId')
  // Tên và đơn vị chỉ để hiển thị; API vẫn kiểm tra theo `productId`.
  const initial = id ? { id, name: params.get('name') ?? id, unit: params.get('unit') ?? '' } : null
  return <Card key={id ?? 'none'} initial={initial} />
}

/** Trang `/products/stock-card/?productId=…`: không có `productId` thì tự chọn hàng (static export). */
export function StockCardView() {
  return (
    <>
      <PageHeader
        title={t.stockCard.title}
        parent={{ href: '/products/', label: t.stockCard.backToProducts }}
      />
      <Suspense fallback={<Loading />}>
        <FromUrl />
      </Suspense>
    </>
  )
}
