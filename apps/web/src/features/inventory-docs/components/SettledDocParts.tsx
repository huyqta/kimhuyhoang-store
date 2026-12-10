'use client'

import type { UseQueryResult } from '@tanstack/react-query'
import { formatQuantity } from '@kimhuyhoang/shared'
import { useRouter } from 'next/navigation'
import type { BaseSyntheticEvent, ReactNode } from 'react'
import { type Control, Controller, useFieldArray, useFormState } from 'react-hook-form'
import { Button } from '../../../components/ui/button'
import { ErrorAlert } from '../../../components/ui/error-alert'
import { LoadError } from '../../../components/ui/load-error'
import { Loading } from '../../../components/ui/loading'
import { QuantityInput } from '../../../components/ui/number-input'
import { t } from '../../../i18n/vi'
import { errorMessage } from '../../../lib/api/errors'
import { useProductLabels } from '../use-product-labels'
import { useDocEditorData } from '../use-usable-warehouses'
import { DocLineItem, DocLines } from './DocLineParts'
import { type PickedProduct, ProductPicker } from './ProductPicker'

// Phần giao diện chung của phiếu xuất và phiếu chuyển kho (F4): hai phiếu chỉ khác kho và lý do.

interface Warehouse {
  id: string
  name: string
}

interface EditorProps<D> {
  doc: UseQueryResult<D>
  id: string | null
  pickStore: string
  noWarehouse: string
  /** Phiếu đã lưu: chỉ xem. `active` là mọi kho đang hoạt động, để hiện tên kho. */
  view: (doc: D, active: Warehouse[]) => ReactNode
  /** Phiếu mới: `usable` là kho xuất được, `active` là mọi kho đang hoạt động. */
  form: (warehouses: { usable: Warehouse[]; active: Warehouse[] }) => ReactNode
}

/** Chờ dữ liệu rồi chọn giữa xem phiếu đã lưu và form phiếu mới. */
export function SettledDocEditor<D>({
  doc,
  id,
  pickStore,
  noWarehouse,
  view,
  form,
}: Readonly<EditorProps<D>>) {
  const { error, ready, storeId, usable, active, retry } = useDocEditorData(doc, id)

  if (error) return <LoadError error={error} onRetry={retry} />
  if (!ready) return <Loading />
  if (doc.data) return view(doc.data, active)
  if (!storeId) return <p>{pickStore}</p>
  if (usable.length === 0) return <p>{noWarehouse}</p>
  return form({ usable, active })
}

interface ReadOnlyLinesProps {
  label: string
  items: { productId: string; productName: string; quantity: number; unit: string }[]
}

/** Dòng hàng của phiếu đã lưu. */
export function ReadOnlyLines({ label, items }: Readonly<ReadOnlyLinesProps>) {
  return (
    <ul aria-label={label} className="divide-y divide-line border-y border-line">
      {items.map((item) => (
        <li key={item.productId} className="flex flex-wrap items-baseline gap-x-4 py-2">
          <span className="font-medium">{item.productName}</span>
          <span className="text-sm tabular-nums">{`${formatQuantity(item.quantity)} ${item.unit}`}</span>
        </li>
      ))}
    </ul>
  )
}

interface QuantityLines {
  items: { productId: string; quantity: number }[]
}

const DEFAULT_QUANTITY = 1000

interface LinesProps<T extends QuantityLines> {
  control: Control<T>
  /** Nhãn ô số lượng, thêm đơn vị của hàng vào cuối. */
  quantity: string
  quantityInvalid: string
}

/** Ô tìm hàng và các dòng hàng (số lượng) của form; dòng nằm trong trường `items` của form. */
export function SettledDocLines<T extends QuantityLines>({
  control,
  quantity,
  quantityInvalid,
}: Readonly<LinesProps<T>>) {
  // Form phiếu xuất và chuyển đều có `items` kiểu `QuantityLines`; chỉ hẹp lại kiểu của `control`.
  const typed = control as unknown as Control<QuantityLines>
  const lines = useFieldArray({ control: typed, name: 'items' })
  const { errors } = useFormState({ control: typed })
  const { remember, labelOf } = useProductLabels()

  const addProduct = (product: PickedProduct) => {
    if (lines.fields.some((line) => line.productId === product.id)) return
    remember(product)
    lines.append({ productId: product.id, quantity: DEFAULT_QUANTITY })
  }

  return (
    <>
      <ProductPicker onPick={addProduct} />
      <DocLines
        isEmpty={lines.fields.length === 0}
        hasError={Boolean(errors.items?.message ?? errors.items?.root)}
      >
        {lines.fields.map((line, index) => {
          const label = labelOf(line.productId)
          return (
            <DocLineItem
              key={line.id}
              name={label.name}
              code={label.code}
              onRemove={() => {
                lines.remove(index)
              }}
            >
              <Controller
                control={typed}
                name={`items.${String(index)}.quantity` as `items.${number}.quantity`}
                render={({ field }) => (
                  <QuantityInput
                    label={`${quantity} (${label.unit})`}
                    error={errors.items?.[index]?.quantity && quantityInvalid}
                    {...field}
                  />
                )}
              />
            </DocLineItem>
          )
        })}
      </DocLines>
    </>
  )
}

interface SaveState<V> {
  mutate: (values: V, options: { onSuccess: () => void }) => void
  isPending: boolean
  error: unknown
}

/** Gửi form; lưu xong thì về danh sách phiếu kho. */
export function useSubmitToList<V>(
  handleSubmit: (onValid: (values: V) => void) => (event?: BaseSyntheticEvent) => Promise<void>,
  save: SaveState<V>,
) {
  const router = useRouter()
  return (event: BaseSyntheticEvent) => {
    void handleSubmit((values) => {
      save.mutate(values, {
        onSuccess: () => {
          router.push('/inventory-docs/')
        },
      })
    })(event)
  }
}

interface FooterProps<V> {
  save: SaveState<V>
  note: string
  submit: string
}

/** Lỗi lưu, lưu ý "không sửa được nữa" và nút hoàn thành phiếu. */
export function SettledDocFooter<V>({ save, note, submit }: Readonly<FooterProps<V>>) {
  return (
    <>
      {Boolean(save.error) && <ErrorAlert message={errorMessage(save.error)} />}
      <p className="text-sm text-muted">{note}</p>
      <Button type="submit" className="self-start" disabled={save.isPending}>
        {save.isPending ? t.common.saving : submit}
      </Button>
    </>
  )
}

interface MoreProps {
  show: boolean
  loading: boolean
  label: string
  onClick: () => void
}

/** Nút "Tải thêm" cuối danh sách phiếu. */
export function MoreButton({ show, loading, label, onClick }: Readonly<MoreProps>) {
  if (!show) return null
  return (
    <Button variant="outline" disabled={loading} onClick={onClick}>
      {loading ? t.common.loading : label}
    </Button>
  )
}
