'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { CreateUserInput, ResetPasswordInput, type User, UserProfile } from '@kimhuyhoang/shared'
import type { ReactNode } from 'react'
import { FormProvider, useForm, type FieldValues, type UseFormReturn } from 'react-hook-form'
import { Button } from '../../../components/ui/button'
import { ErrorAlert } from '../../../components/ui/error-alert'
import { TextField } from '../../../components/ui/text-field'
import { t } from '../../../i18n/vi'
import { errorMessage } from '../../../lib/api/errors'
import { useCreateUser, useResetPassword, useUpdateUser } from '../queries'
import { ProfileFields } from './ProfileFields'

interface FormShellProps<Values extends FieldValues> {
  form: UseFormReturn<Values>
  save: {
    mutate: (values: Values, options: { onSuccess: () => void }) => void
    isPending: boolean
    error: Error | null
  }
  onDone: () => void
  children: ReactNode
}

function FormShell<Values extends FieldValues>({
  form,
  save,
  onDone,
  children,
}: Readonly<FormShellProps<Values>>) {
  return (
    <FormProvider {...form}>
      <form
        noValidate
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          void form.handleSubmit((values) => {
            save.mutate(values, { onSuccess: onDone })
          })(event)
        }}
      >
        {children}
        {save.error && <ErrorAlert message={errorMessage(save.error)} />}
        <Button type="submit" disabled={save.isPending}>
          {save.isPending ? t.common.saving : t.common.save}
        </Button>
      </form>
    </FormProvider>
  )
}

export function CreateUserForm({ onDone }: Readonly<{ onDone: () => void }>) {
  const form = useForm<CreateUserInput>({
    resolver: zodResolver(CreateUserInput),
    defaultValues: { username: '', password: '', fullName: '', role: 'USER', storeIds: [] },
  })
  const { errors } = form.formState

  return (
    <FormShell form={form} save={useCreateUser()} onDone={onDone}>
      <TextField
        label={t.auth.username}
        autoComplete="off"
        autoCapitalize="none"
        error={errors.username && t.users.usernameInvalid}
        {...form.register('username')}
      />
      <TextField
        label={t.auth.password}
        type="password"
        autoComplete="new-password"
        error={errors.password && t.users.passwordInvalid}
        {...form.register('password')}
      />
      <ProfileFields />
    </FormShell>
  )
}

interface EditUserFormProps {
  user: User
  isSelf: boolean
  onDone: () => void
}

export function EditUserForm({ user, isSelf, onDone }: Readonly<EditUserFormProps>) {
  const { fullName, role, storeIds } = user
  const form = useForm<UserProfile>({
    resolver: zodResolver(UserProfile),
    defaultValues: { fullName, role, storeIds },
  })

  return (
    <FormShell form={form} save={useUpdateUser(user.id)} onDone={onDone}>
      <ProfileFields isSelf={isSelf} />
    </FormShell>
  )
}

export function ResetPasswordForm({ user, onDone }: Readonly<{ user: User; onDone: () => void }>) {
  const form = useForm<ResetPasswordInput>({
    resolver: zodResolver(ResetPasswordInput),
    defaultValues: { password: '' },
  })

  return (
    <FormShell form={form} save={useResetPassword(user.id)} onDone={onDone}>
      <p>{t.users.resetHint(user.fullName)}</p>
      <TextField
        label={t.users.newPassword}
        type="password"
        autoComplete="new-password"
        error={form.formState.errors.password && t.users.passwordInvalid}
        {...form.register('password')}
      />
    </FormShell>
  )
}
