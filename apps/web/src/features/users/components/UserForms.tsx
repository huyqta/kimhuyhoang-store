'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { CreateUserInput, ResetPasswordInput, type User, UserProfile } from '@kimhuyhoang/shared'
import { useForm } from 'react-hook-form'
import { FormShell } from '../../../components/ui/form-shell'
import { TextField } from '../../../components/ui/text-field'
import { t } from '../../../i18n/vi'
import { useCreateUser, useResetPassword, useUpdateUser } from '../queries'
import { ProfileFields } from './ProfileFields'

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
