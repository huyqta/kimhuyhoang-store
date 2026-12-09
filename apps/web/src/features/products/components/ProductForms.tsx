'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import {
  type CategoryRow,
  CreateProductInput,
  formatMoney,
  type ProductForAdmin,
  ProductProfile,
} from '@kimhuyhoang/shared'
import { useController, useForm, useFormContext } from 'react-hook-form'
import { FormShell } from '../../../components/ui/form-shell'
import { MoneyInput, QuantityInput } from '../../../components/ui/number-input'
import { SelectField } from '../../../components/ui/select-field'
import { TextField } from '../../../components/ui/text-field'
import { t } from '../../../i18n/vi'
import { CategoryOptions } from '../../categories/components/CategoryOptions'
import { useCreateProduct, useUpdateProduct } from '../queries'

type NumberName = 'salePrice' | 'costPrice' | 'minStock'

function NumberField({ name, label }: Readonly<{ name: NumberName; label: string }>) {
  const { field, fieldState } = useController<CreateProductInput, NumberName>({ name })
  const [Input, invalid] =
    name === 'minStock' ? [QuantityInput, t.products.quantityInvalid] : [MoneyInput, t.products.moneyInvalid]
  return <Input label={label} error={fieldState.error && invalid} {...field} />
}

/** Phần chung của form thêm và sửa. */
function ProfileFields({ categories }: Readonly<{ categories: CategoryRow[] }>) {
  const { register, formState } = useFormContext<ProductProfile>()
  const { errors } = formState
  return (
    <>
      <TextField
        label={t.products.name}
        autoComplete="off"
        error={errors.name && t.products.nameInvalid}
        {...register('name')}
      />
      <TextField
        label={t.products.code}
        autoComplete="off"
        autoCapitalize="characters"
        error={errors.code && t.products.codeInvalid}
        {...register('code')}
      />
      <TextField
        label={t.products.barcode}
        autoComplete="off"
        error={errors.barcode && t.products.tooLong}
        {...register('barcode')}
      />
      <SelectField
        label={t.products.category}
        {...register('categoryId', { setValueAs: (value: string | null) => (value === '' ? null : value) })}
      >
        <option value="">{t.products.noCategory}</option>
        <CategoryOptions rows={categories} />
      </SelectField>
      <TextField
        label={t.products.unit}
        autoComplete="off"
        error={errors.unit && t.products.unitInvalid}
        {...register('unit')}
      />
      <NumberField name="salePrice" label={t.products.salePrice} />
      <NumberField name="minStock" label={t.products.minStock} />
      <TextField
        label={t.products.note}
        autoComplete="off"
        error={errors.note && t.products.tooLong}
        {...register('note')}
      />
    </>
  )
}

interface FormProps {
  categories: CategoryRow[]
  onDone: () => void
}

const EMPTY: CreateProductInput = {
  code: '',
  barcode: '',
  name: '',
  categoryId: null,
  unit: '',
  salePrice: 0,
  costPrice: 0,
  minStock: 0,
  note: '',
}

export function CreateProductForm({ categories, onDone }: Readonly<FormProps>) {
  const form = useForm<CreateProductInput>({
    resolver: zodResolver(CreateProductInput),
    defaultValues: EMPTY,
  })

  return (
    <FormShell form={form} save={useCreateProduct()} onDone={onDone}>
      <p className="text-sm text-ink/70">{t.products.codeAuto}</p>
      <ProfileFields categories={categories} />
      <NumberField name="costPrice" label={t.products.initialCostPrice} />
    </FormShell>
  )
}

export function EditProductForm({
  product,
  categories,
  onDone,
}: Readonly<FormProps & { product: ProductForAdmin }>) {
  const { code, barcode, name, categoryId, unit, salePrice, minStock, note } = product
  const form = useForm<ProductProfile>({
    resolver: zodResolver(ProductProfile),
    defaultValues: { code, barcode, name, categoryId, unit, salePrice, minStock, note },
  })

  return (
    <FormShell
      form={form}
      save={useUpdateProduct(product.id)}
      submitLabel={t.products.saveInfo}
      onDone={onDone}
    >
      <ProfileFields categories={categories} />
      <p className="text-sm text-ink/70">{t.products.costPriceFixed(formatMoney(product.costPrice))}</p>
    </FormShell>
  )
}
