'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { CreateCustomerInput, type Customer, CustomerEditForm, CustomerProfile } from '@kimhuyhoang/shared'
import { useController, useForm, useFormContext } from 'react-hook-form'
import { FormShell } from '../../../components/ui/form-shell'
import { MoneyInput, OptionalMoneyInput } from '../../../components/ui/number-input'
import { TextField } from '../../../components/ui/text-field'
import { t } from '../../../i18n/vi'
import { useCurrentUser } from '../../auth/queries'
import { useCreateCustomer, useUpdateCustomer } from '../queries'

/** Chỉ để dễ dùng; API mới là nơi chặn nhân viên đặt hạn mức. */
const useIsAdmin = () => useCurrentUser().data?.role === 'ADMIN'

/** Phần chung của form thêm và sửa. */
function ProfileFields() {
  const { register, formState } = useFormContext<CustomerProfile>()
  const { errors } = formState
  return (
    <>
      <TextField
        label={t.customers.name}
        autoComplete="off"
        error={errors.name && t.customers.nameInvalid}
        {...register('name')}
      />
      <TextField
        label={t.customers.phone}
        type="tel"
        autoComplete="off"
        error={errors.phone && t.customers.phoneInvalid}
        {...register('phone')}
      />
      <TextField
        label={t.customers.address}
        autoComplete="off"
        error={errors.address && t.customers.tooLong}
        {...register('address')}
      />
      <TextField
        label={t.customers.group}
        autoComplete="off"
        error={errors.groupName && t.customers.tooLong}
        {...register('groupName')}
      />
      <TextField
        label={t.customers.note}
        autoComplete="off"
        error={errors.note && t.customers.tooLong}
        {...register('note')}
      />
    </>
  )
}

function NewDebtLimitField() {
  const { field, fieldState } = useController<CreateCustomerInput, 'debtLimit'>({ name: 'debtLimit' })
  return (
    <OptionalMoneyInput
      label={t.customers.debtLimitOrDefault}
      error={fieldState.error && t.customers.moneyInvalid}
      {...field}
      value={field.value ?? null}
    />
  )
}

function DebtLimitField() {
  const { field, fieldState } = useController<CustomerEditForm, 'debtLimit'>({ name: 'debtLimit' })
  return (
    <MoneyInput
      label={t.customers.debtLimit}
      error={fieldState.error && t.customers.moneyInvalid}
      {...field}
    />
  )
}

interface CreateCustomerFormProps {
  /** Điền sẵn từ chữ đang tìm. */
  initial?: { name?: string; phone?: string }
  onCreated?: (customer: Customer) => void
  onDone: () => void
}

export function CreateCustomerForm({ initial, onCreated, onDone }: Readonly<CreateCustomerFormProps>) {
  const isAdmin = useIsAdmin()
  const create = useCreateCustomer()
  const form = useForm<CreateCustomerInput>({
    resolver: zodResolver(CreateCustomerInput),
    defaultValues: { name: '', phone: '', address: '', groupName: '', note: '', ...initial },
  })
  const save = {
    isPending: create.isPending,
    error: create.error,
    mutate: (values: CreateCustomerInput, { onSuccess }: { onSuccess: () => void }) => {
      create.mutate(values, {
        onSuccess: (customer) => {
          onCreated?.(customer)
          onSuccess()
        },
      })
    },
  }

  return (
    <FormShell form={form} save={save} onDone={onDone}>
      <ProfileFields />
      {isAdmin && <NewDebtLimitField />}
    </FormShell>
  )
}

export function EditCustomerForm({ customer, onDone }: Readonly<{ customer: Customer; onDone: () => void }>) {
  const isAdmin = useIsAdmin()
  const { name, phone, address, groupName, note, debtLimit } = customer
  const values: CustomerEditForm = { name, phone, address, groupName, note, debtLimit }
  // Schema của nhân viên bỏ `debtLimit` khỏi dữ liệu gửi đi; của Admin thì giữ.
  const schema: typeof CustomerProfile = isAdmin ? CustomerEditForm : CustomerProfile
  const form = useForm<CustomerProfile>({ resolver: zodResolver(schema), defaultValues: values })

  return (
    <FormShell form={form} save={useUpdateCustomer(customer.id)} onDone={onDone}>
      <ProfileFields />
      {isAdmin && <DebtLimitField />}
    </FormShell>
  )
}
