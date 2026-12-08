'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { CreateStoreInput, type Store, StoreProfile } from '@kimhuyhoang/shared'
import { useForm, useFormContext } from 'react-hook-form'
import { FormShell } from '../../../components/ui/form-shell'
import { TextField } from '../../../components/ui/text-field'
import { t } from '../../../i18n/vi'
import { useCreateStore, useUpdateStore } from '../queries'

/** Phần chung của form thêm và sửa. */
function ProfileFields() {
  const { register, formState } = useFormContext<StoreProfile>()
  const { errors } = formState
  return (
    <>
      <TextField
        label={t.stores.name}
        autoComplete="off"
        error={errors.name && t.stores.nameInvalid}
        {...register('name')}
      />
      <TextField
        label={t.stores.address}
        autoComplete="off"
        error={errors.address && t.stores.tooLong}
        {...register('address')}
      />
      <TextField
        label={t.stores.phone}
        type="tel"
        autoComplete="off"
        error={errors.phone && t.stores.tooLong}
        {...register('phone')}
      />
      <TextField
        label={t.stores.receiptFooter}
        autoComplete="off"
        error={errors.receiptFooter && t.stores.tooLong}
        {...register('receiptFooter')}
      />
    </>
  )
}

export function CreateStoreForm({ onDone }: Readonly<{ onDone: () => void }>) {
  const form = useForm<CreateStoreInput>({
    resolver: zodResolver(CreateStoreInput),
    defaultValues: { code: '', name: '', address: '', phone: '', receiptFooter: '', warehouseName: '' },
  })
  const { errors } = form.formState

  return (
    <FormShell form={form} save={useCreateStore()} onDone={onDone}>
      <TextField
        label={t.stores.code}
        autoComplete="off"
        autoCapitalize="characters"
        error={errors.code && t.stores.codeInvalid}
        {...form.register('code')}
      />
      <ProfileFields />
      <TextField
        label={t.stores.defaultWarehouseName}
        autoComplete="off"
        error={errors.warehouseName && t.warehouses.nameInvalid}
        {...form.register('warehouseName')}
      />
    </FormShell>
  )
}

export function EditStoreForm({ store, onDone }: Readonly<{ store: Store; onDone: () => void }>) {
  const { name, address, phone, receiptFooter } = store
  const form = useForm<StoreProfile>({
    resolver: zodResolver(StoreProfile),
    defaultValues: { name, address, phone, receiptFooter },
  })

  return (
    <FormShell form={form} save={useUpdateStore(store.id)} onDone={onDone}>
      <ProfileFields />
    </FormShell>
  )
}
