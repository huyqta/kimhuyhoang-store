'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import {
  formatMoney,
  type ProductForAdmin,
  type Store,
  type StorePrices,
  UpdateStorePricesInput,
} from '@kimhuyhoang/shared'
import { useState } from 'react'
import { useController, useForm } from 'react-hook-form'
import { FormShell } from '../../../components/ui/form-shell'
import { LoadError } from '../../../components/ui/load-error'
import { Loading } from '../../../components/ui/loading'
import { OptionalMoneyInput } from '../../../components/ui/number-input'
import { t } from '../../../i18n/vi'
import { useStores } from '../../stores/queries'
import { useSetStorePrices, useStorePrices } from '../queries'

function PriceField({ index, label }: Readonly<{ index: number; label: string }>) {
  const { field, fieldState } = useController<UpdateStorePricesInput, `prices.${number}.salePrice`>({
    name: `prices.${String(index) as `${number}`}.salePrice`,
  })
  return <OptionalMoneyInput label={label} error={fieldState.error && t.products.moneyInvalid} {...field} />
}

/** Cửa hàng và giá đã lưu, chụp cùng một lần: ô nhập và giá trị của form không lệch nhau. */
interface Snapshot {
  stores: Store[]
  defaults: UpdateStorePricesInput
}

function toSnapshot(stores: Store[], { items }: StorePrices): Snapshot {
  const active = stores.filter((store) => store.isActive)
  const saved = new Map(items.map((item) => [item.storeId, item.salePrice]))
  const prices = active.map(({ id }) => ({ storeId: id, salePrice: saved.get(id) ?? null }))
  return { stores: active, defaults: { prices } }
}

type FormProps = Readonly<{ product: ProductForAdmin; snapshot: Snapshot; onDone: () => void }>

function PricesForm({ product, snapshot, onDone }: FormProps) {
  const form = useForm<UpdateStorePricesInput>({
    resolver: zodResolver(UpdateStorePricesInput),
    defaultValues: snapshot.defaults,
  })
  const { dirtyFields } = form.formState
  const save = useSetStorePrices(product.id)
  // Chỉ gửi ô đã sửa: không ghi đè giá người khác vừa đổi ở cửa hàng khác.
  const saveChanged: typeof save.mutate = ({ prices }, options) => {
    const changed = prices.filter((_, index) => dirtyFields.prices?.[index]?.salePrice)
    if (changed.length === 0) onDone()
    else save.mutate({ prices: changed }, options)
  }

  return (
    <FormShell
      form={form}
      save={{ ...save, mutate: saveChanged }}
      submitLabel={t.products.saveStorePrices}
      onDone={onDone}
    >
      <p className="text-sm text-ink/70">{t.products.storePricesHint(formatMoney(product.salePrice))}</p>
      {snapshot.stores.map((store, index) => (
        <PriceField key={store.id} index={index} label={t.products.priceAt(store.name)} />
      ))}
    </FormShell>
  )
}

/** Giá riêng ở từng cửa hàng đang hoạt động; cửa hàng đã ngừng giữ nguyên giá đã đặt. */
export function StorePricesForm({
  product,
  onDone,
}: Readonly<{ product: ProductForAdmin; onDone: () => void }>) {
  const stores = useStores()
  const prices = useStorePrices(product.id)
  const [snapshot, setSnapshot] = useState<Snapshot>()

  // Chờ dữ liệu tải sau khi mở: bản trong cache có thể thiếu cửa hàng hoặc giá vừa đổi.
  const isFresh = [stores, prices].every((query) => query.isFetchedAfterMount && query.isSuccess)
  if (!snapshot && isFresh && stores.data && prices.data) setSnapshot(toSnapshot(stores.data, prices.data))

  if (!snapshot) {
    const error = stores.error ?? prices.error
    const retry = () => void Promise.all([stores.refetch(), prices.refetch()])
    return error ? <LoadError error={error} onRetry={retry} /> : <Loading />
  }
  if (snapshot.stores.length === 0) return <p className="text-ink/70">{t.products.noStores}</p>
  return <PricesForm product={product} snapshot={snapshot} onDone={onDone} />
}
