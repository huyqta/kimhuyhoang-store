'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { CreateExportDocInput, EXPORT_REASONS, newUuid } from '@kimhuyhoang/shared'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { Controller, useFieldArray, useForm } from 'react-hook-form'
import { Button } from '../../../components/ui/button'
import { ErrorAlert } from '../../../components/ui/error-alert'
import { QuantityInput } from '../../../components/ui/number-input'
import { SelectField } from '../../../components/ui/select-field'
import { TextField } from '../../../components/ui/text-field'
import { t } from '../../../i18n/vi'
import { errorMessage } from '../../../lib/api/errors'
import { useCreateExportDoc } from '../export-queries'
import { useProductLabels } from '../use-product-labels'
import { DocLineItem, DocLines, WarehouseSelect } from './DocLineParts'
import { type PickedProduct, ProductPicker } from './ProductPicker'

// ID phiếu sinh ở trình duyệt (docId), không phải giá trị người dùng nhập.
const FormSchema = CreateExportDocInput.omit({ id: true })

const DEFAULT_QUANTITY = 1000

/** F4: form phiếu xuất. ID phiếu sinh một lần khi mở form để lưu hai lần không xuất hai lần (R13). */
export function ExportDocForm({ warehouses }: Readonly<{ warehouses: { id: string; name: string }[] }>) {
  const router = useRouter()
  const [docId] = useState(() => newUuid())
  const { remember, labelOf } = useProductLabels()
  const save = useCreateExportDoc(docId)
  const form = useForm({
    resolver: zodResolver(FormSchema),
    // Không có lý do mặc định: bắt buộc người dùng chọn.
    defaultValues: { warehouseId: warehouses[0]?.id ?? '', note: '', items: [] },
  })
  const { register, control, formState, handleSubmit } = form
  const lines = useFieldArray({ control, name: 'items' })

  const addProduct = (product: PickedProduct) => {
    if (lines.fields.some((line) => line.productId === product.id)) return
    remember(product)
    lines.append({ productId: product.id, quantity: DEFAULT_QUANTITY })
  }

  const { errors } = formState
  return (
    <form
      noValidate
      className="flex max-w-2xl flex-col gap-4"
      onSubmit={(event) => {
        void handleSubmit((values) => {
          save.mutate(values, {
            onSuccess: () => {
              router.push('/inventory-docs/')
            },
          })
        })(event)
      }}
    >
      <WarehouseSelect label={t.exportDocs.warehouse} warehouses={warehouses} {...register('warehouseId')} />
      <SelectField label={t.exportDocs.reason} defaultValue="" {...register('reason')}>
        <option value="" disabled>
          {t.exportDocs.reasonPlaceholder}
        </option>
        {EXPORT_REASONS.map((value) => (
          <option key={value} value={value}>
            {t.exportDocs.reasons[value]}
          </option>
        ))}
      </SelectField>
      {errors.reason && <ErrorAlert message={t.exportDocs.reasonInvalid} />}
      <TextField
        label={t.exportDocs.note}
        autoComplete="off"
        error={errors.note && t.exportDocs.tooLong}
        {...register('note')}
      />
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
                control={control}
                name={`items.${String(index)}.quantity` as `items.${number}.quantity`}
                render={({ field }) => (
                  <QuantityInput
                    label={`${t.exportDocs.quantity} (${label.unit})`}
                    error={errors.items?.[index]?.quantity && t.exportDocs.quantityInvalid}
                    {...field}
                  />
                )}
              />
            </DocLineItem>
          )
        })}
      </DocLines>
      {errors.warehouseId && <ErrorAlert message={t.exportDocs.warehouseInvalid} />}
      {save.error && <ErrorAlert message={errorMessage(save.error)} />}
      <p className="text-sm text-ink/70">{t.exportDocs.completeNote}</p>
      <Button type="submit" className="self-start" disabled={save.isPending}>
        {save.isPending ? t.common.saving : t.exportDocs.complete}
      </Button>
    </form>
  )
}
