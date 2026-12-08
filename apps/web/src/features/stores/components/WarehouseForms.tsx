'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { type Warehouse, WarehouseProfile } from '@kimhuyhoang/shared'
import { useForm, useFormContext } from 'react-hook-form'
import { FormShell } from '../../../components/ui/form-shell'
import { TextField } from '../../../components/ui/text-field'
import { t } from '../../../i18n/vi'
import { useCreateWarehouse, useUpdateWarehouse } from '../queries'

/** Phần chung của form thêm và sửa. */
function ProfileFields() {
  const { register, formState } = useFormContext<WarehouseProfile>()
  const { errors } = formState
  return (
    <>
      <TextField
        label={t.warehouses.name}
        autoComplete="off"
        error={errors.name && t.warehouses.nameInvalid}
        {...register('name')}
      />
      <TextField
        label={t.stores.address}
        autoComplete="off"
        error={errors.address && t.stores.tooLong}
        {...register('address')}
      />
      <label className="flex min-h-11 items-center gap-3">
        <input type="checkbox" className="size-5 accent-accent" {...register('allowNegativeStock')} />
        {t.warehouses.allowNegative}
      </label>
    </>
  )
}

const useProfileForm = ({ name, address, allowNegativeStock }: WarehouseProfile) =>
  useForm<WarehouseProfile>({
    resolver: zodResolver(WarehouseProfile),
    defaultValues: { name, address, allowNegativeStock },
  })

/** `storeId` là `null` khi thêm kho tổng. */
export function CreateWarehouseForm({
  storeId,
  onDone,
}: Readonly<{ storeId: string | null; onDone: () => void }>) {
  const form = useProfileForm({ name: '', address: '', allowNegativeStock: false })
  const create = useCreateWarehouse()
  const save = {
    ...create,
    mutate: (values: WarehouseProfile, options: { onSuccess: () => void }) => {
      create.mutate({ ...values, storeId }, options)
    },
  }

  return (
    <FormShell form={form} save={save} onDone={onDone}>
      <ProfileFields />
    </FormShell>
  )
}

export function EditWarehouseForm({
  warehouse,
  onDone,
}: Readonly<{ warehouse: Warehouse; onDone: () => void }>) {
  const form = useProfileForm(warehouse)

  return (
    <FormShell form={form} save={useUpdateWarehouse(warehouse.id)} onDone={onDone}>
      <ProfileFields />
    </FormShell>
  )
}
