'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { type ImportDoc, ImportDocContent, IMPORT_REASONS, newUuid } from '@kimhuyhoang/shared'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { Controller, useFieldArray, useForm, useWatch } from 'react-hook-form'
import {
  DocumentActionBar,
  DocumentEditor,
  DocumentFields,
  DocumentHeader,
  LineCell,
  LineValue,
} from '../../../components/layout/document-editor'
import { Button } from '../../../components/ui/button'
import { ErrorAlert } from '../../../components/ui/error-alert'
import { MoneyInput, QuantityInput } from '../../../components/ui/number-input'
import { SelectField } from '../../../components/ui/select-field'
import { StatusBadge } from '../../../components/ui/status-badge'
import { TextField } from '../../../components/ui/text-field'
import { t } from '../../../i18n/vi'
import { errorMessage } from '../../../lib/api/errors'
import { formatTotal } from '../format-total'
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
  const items = useWatch({ control, name: 'items' })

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
      onSubmit={(event) => {
        event.preventDefault()
      }}
    >
      <DocumentEditor>
        <DocumentHeader>
          {draft && (
            <p className="flex items-center gap-2 text-sm font-medium">
              {draft.docNo} <StatusBadge status={draft.status} />
            </p>
          )}
          <DocumentFields>
            <div className="flex flex-col gap-1.5">
              <WarehouseSelect
                label={t.importDocs.warehouse}
                warehouses={warehouses}
                {...register('warehouseId')}
              />
              {errors.warehouseId && <ErrorAlert message={t.importDocs.warehouseInvalid} />}
            </div>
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
          </DocumentFields>
        </DocumentHeader>
        <DocLines
          picker={<ProductPicker onPick={addProduct} />}
          columns={[t.importDocs.quantity, t.importDocs.unitPrice, t.documentEditor.amount]}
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
                detail={`${label.code} · ${label.unit}`}
                onRemove={() => {
                  lines.remove(index)
                }}
              >
                <LineCell>
                  <Controller
                    control={control}
                    name={`items.${String(index)}.quantity` as `items.${number}.quantity`}
                    render={({ field }) => (
                      <QuantityInput
                        label={`${t.importDocs.quantity} (${label.unit})`}
                        labelClassName="md:sr-only"
                        error={lineErrors?.quantity && t.importDocs.quantityInvalid}
                        {...field}
                      />
                    )}
                  />
                </LineCell>
                <LineCell>
                  <Controller
                    control={control}
                    name={`items.${String(index)}.unitPrice` as `items.${number}.unitPrice`}
                    render={({ field }) => (
                      <MoneyInput
                        label={t.importDocs.unitPrice}
                        labelClassName="md:sr-only"
                        error={lineErrors?.unitPrice && t.importDocs.priceInvalid}
                        {...field}
                      />
                    )}
                  />
                </LineCell>
                <LineValue
                  label={t.documentEditor.amount}
                  value={formatTotal(items.slice(index, index + 1))}
                />
              </DocLineItem>
            )
          })}
        </DocLines>
        <DocumentActionBar
          totals={[{ label: t.documentEditor.total, value: formatTotal(items) }]}
          notice={
            <>
              {save.error && <ErrorAlert message={errorMessage(save.error)} />}
              <p className="text-xs text-muted">{t.importDocs.completeNote}</p>
            </>
          }
        >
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
        </DocumentActionBar>
      </DocumentEditor>
    </form>
  )
}
