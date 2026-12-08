'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { ChangePasswordForm as Schema } from '@kimhuyhoang/shared'
import { useForm } from 'react-hook-form'
import { Button } from '../../../components/ui/button'
import { ErrorAlert } from '../../../components/ui/error-alert'
import { TextField } from '../../../components/ui/text-field'
import { t } from '../../../i18n/vi'
import { errorMessage } from '../../../lib/api/errors'
import { useChangePassword } from '../queries'

export function ChangePasswordForm() {
  const change = useChangePassword()
  const { register, handleSubmit, formState } = useForm<Schema>({
    resolver: zodResolver(Schema),
    defaultValues: { currentPassword: '', newPassword: '', confirmPassword: '' },
  })
  const { errors } = formState

  return (
    <form
      noValidate
      className="flex max-w-sm flex-col gap-4"
      onSubmit={(event) => {
        void handleSubmit(({ currentPassword, newPassword }) => {
          change.mutate({ currentPassword, newPassword })
        })(event)
      }}
    >
      <p className="text-sm text-ink/70">{t.account.changePasswordHint}</p>
      <TextField
        label={t.account.currentPassword}
        type="password"
        autoComplete="current-password"
        error={errors.currentPassword && t.auth.passwordInvalid}
        {...register('currentPassword')}
      />
      <TextField
        label={t.account.newPassword}
        type="password"
        autoComplete="new-password"
        error={errors.newPassword && t.users.passwordInvalid}
        {...register('newPassword')}
      />
      <TextField
        label={t.account.confirmPassword}
        type="password"
        autoComplete="new-password"
        error={errors.confirmPassword && t.account.confirmMismatch}
        {...register('confirmPassword')}
      />
      {change.isError && <ErrorAlert message={errorMessage(change.error)} />}
      <Button type="submit" disabled={change.isPending}>
        {change.isPending ? t.common.saving : t.account.changePassword}
      </Button>
    </form>
  )
}
