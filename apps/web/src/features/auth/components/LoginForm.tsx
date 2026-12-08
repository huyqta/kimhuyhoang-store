'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { LoginInput, PASSWORD_MAX_LENGTH } from '@kimhuyhoang/shared'
import { useForm } from 'react-hook-form'
import { Button } from '../../../components/ui/button'
import { ErrorAlert } from '../../../components/ui/error-alert'
import { TextField } from '../../../components/ui/text-field'
import { t } from '../../../i18n/vi'
import { errorMessage } from '../../../lib/api/errors'
import { useLogin } from '../queries'

export function LoginForm() {
  const login = useLogin()
  const { register, handleSubmit, formState } = useForm<LoginInput>({
    resolver: zodResolver(LoginInput),
    defaultValues: { username: '', password: '' },
  })

  return (
    // method="post": nếu bấm gửi trước khi JavaScript chạy, mật khẩu không bị đưa lên URL.
    <form
      method="post"
      noValidate
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        void handleSubmit((values) => {
          login.mutate(values)
        })(event)
      }}
    >
      <TextField
        label={t.auth.username}
        autoComplete="username"
        autoCapitalize="none"
        spellCheck={false}
        error={formState.errors.username && t.auth.usernameInvalid}
        {...register('username')}
      />
      <TextField
        label={t.auth.password}
        type="password"
        autoComplete="current-password"
        maxLength={PASSWORD_MAX_LENGTH}
        error={formState.errors.password && t.auth.passwordInvalid}
        {...register('password')}
      />
      {login.isError && <ErrorAlert message={errorMessage(login.error)} />}
      <Button type="submit" disabled={login.isPending}>
        {login.isPending ? t.auth.submitting : t.auth.submit}
      </Button>
    </form>
  )
}
