'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { type ImportDoc, ImportDocContent, IMPORT_REASONS, newUuid } from '@kimhuyhoang/shared'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { Controller, useFieldArray, useForm } from 'react-hook-form'
import { Button } from '../../../components/ui/button'
import { ErrorAlert } from '../../../components/ui/error-alert'
import { MoneyInput, QuantityInput } from '../../../components/ui/number-input'
import { SelectField } from '../../../components/ui/select-field'
import { TextField } from '../../../components/ui/text-field'
import { t } from '../../../i18n/vi'
import { errorMessage } from '../../../lib/api/errors'
import { useSaveImportDoc } from '../queries'
import { type ProductLabels, useProductLabels } from '../use-product-labels'
import { DocLineItem, DocLines, WarehouseSelect } from './DocLineParts'
import { type PickedProduct, ProductPicker } from './ProductPicker'

const DEFAULT_QUANTITY = 1000

const labelsOf = (doc?: ImportDoc): ProductLabels =>
  Object.fromEntries(
    (doc?.items ?? []).map((item) => [
      item.productId,
      { code: item.productCode, name: item.productName, unit: item.unit },
    ]),
  )

interface ImportDocFormProps {
  warehouses: { id: string; name: string }[]
  /** Phiếu nháp đang sửa; không có thì là phiếu mới. */
  draft?: ImportDoc
}

/** F3: form phiếu nhập. ID phiếu sinh một lần khi mở form để gửi lại không tạo trùng (R13). */
export function ImportDocForm({ warehouses, draft }: Readonly<ImportDocFormProps>) {
  const router = useRouter()
  const [docId] = useState(() => draft?.id ?? newUuid())
  const { remember, labelOf } = useProductLabels(labelsOf(draft))
  const save = useSaveImportDoc(docId, draft !== undefined)
  const form = useForm<ImportDocContent>({
    resolver: zodResolver(ImportDocContent),
    defaultValues: {
      warehouseId: draft?.warehouseId ?? warehouses[0]?.id ?? '',
      reason: draft?.reason ?? 'PURCHASE',
      supplierName: draft?.supplierName ?? '',
      note: draft?.note ?? '',
      status: 'DRAFT',
      items:
        draft?.items.map(({ productId, quantity, unitPrice }) => ({ productId, quantity, unitPrice })) ?? [],
    },
  })
  const { register, control, formState, setValue, handleSubmit } = form
  const lines = useFieldArray({ control, name: 'items' })

  const addProduct = (product: PickedProduct) => {
    if (lines.fields.some((line) => line.productId === product.id)) return
    remember(product)
    lines.append({ productId: product.id, quantity: DEFAULT_QUANTITY, unitPrice: 0 })
  }

  const submit = (status: 'DRAFT' | 'DONE') => {
    setValue('status', status)
    void handleSubmit((values) => {
      save.mutate(values, {
        onSuccess: () => {
          router.push('/inventory-docs/')
        },
      })
    })()
  }

  const { errors } = formState
  return (
    <form
      noValidate
      className="flex max-w-2xl flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault()
      }}
    >
      <WarehouseSelect label={t.importDocs.warehouse} warehouses={warehouses} {...register('warehouseId')} />
      <SelectField label={t.importDocs.reason} {...register('reason')}>
        {IMPORT_REASONS.map((value) => (
          <option key={value} value={value}>
            {t.importDocs.reasons[value]}
          </option>
        ))}
      </SelectField>
      <TextField
        label={t.importDocs.supplier}
        autoComplete="off"
        error={errors.supplierName && t.importDocs.tooLong}
        {...register('supplierName')}
      />
      <TextField
        label={t.importDocs.note}
        autoComplete="off"
        error={errors.note && t.importDocs.tooLong}
        {...register('note')}
      />
      <ProductPicker onPick={addProduct} />
      <DocLines
        isEmpty={lines.fields.length === 0}
        hasError={Boolean(errors.items?.message ?? errors.items?.root)}
      >
        {lines.fields.map((line, index) => {
          const label = labelOf(line.productId)
          const lineErrors = errors.items?.[index]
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
                    label={`${t.importDocs.quantity} (${label.unit})`}
                    error={lineErrors?.quantity && t.importDocs.quantityInvalid}
                    {...field}
                  />
                )}
              />
              <Controller
                control={control}
                name={`items.${String(index)}.unitPrice` as `items.${number}.unitPrice`}
                render={({ field }) => (
                  <MoneyInput
                    label={t.importDocs.unitPrice}
                    error={lineErrors?.unitPrice && t.importDocs.priceInvalid}
                    {...field}
                  />
                )}
              />
            </DocLineItem>
          )
        })}
      </DocLines>
      {errors.warehouseId && <ErrorAlert message={t.importDocs.warehouseInvalid} />}
      {save.error && <ErrorAlert message={errorMessage(save.error)} />}
      <p className="text-sm text-ink/70">{t.importDocs.completeNote}</p>
      <div className="flex flex-wrap gap-2">
        <Button
          variant="outline"
          disabled={save.isPending}
          onClick={() => {
            submit('DRAFT')
          }}
        >
          {t.importDocs.saveDraft}
        </Button>
        <Button
          disabled={save.isPending}
          onClick={() => {
            submit('DONE')
          }}
        >
          {save.isPending ? t.common.saving : t.importDocs.complete}
        </Button>
      </div>
    </form>
  )
}
