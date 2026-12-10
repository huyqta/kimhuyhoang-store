'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { Settings } from '@kimhuyhoang/shared'
import { useController, useForm } from 'react-hook-form'
import { FormShell } from '../../../components/ui/form-shell'
import { LoadError } from '../../../components/ui/load-error'
import { Loading } from '../../../components/ui/loading'
import { MoneyInput } from '../../../components/ui/number-input'
import { t } from '../../../i18n/vi'
import { useSaveSettings, useSettings } from '../queries'

function DebtSettingsForm({ current }: Readonly<{ current: Settings }>) {
  const save = useSaveSettings()
  const form = useForm<Settings>({ resolver: zodResolver(Settings), defaultValues: current })
  const { field, fieldState } = useController({ control: form.control, name: 'defaultDebtLimit' })

  return (
    <FormShell
      form={form}
      save={save}
      // Form nằm ngay trên trang, không có hộp thoại để đóng.
      onDone={() => undefined}
    >
      <MoneyInput
        label={t.settings.defaultDebtLimit}
        error={fieldState.error && t.customers.moneyInvalid}
        {...field}
        onChange={(value) => {
          // Số đã đổi thì chữ "Đã lưu" không còn đúng.
          save.reset()
          field.onChange(value)
        }}
      />
      <p className="text-sm text-ink/70">{t.settings.defaultDebtLimitHint}</p>
      {save.isSuccess && <p role="status">{t.settings.saved}</p>}
    </FormShell>
  )
}

export function DebtSettings() {
  const { data, error, refetch } = useSettings()
  return (
    <section aria-labelledby="debt-settings" className="flex max-w-md flex-col gap-3">
      <h2 id="debt-settings" className="font-semibold">
        {t.settings.debtTitle}
      </h2>
      {data ? (
        <DebtSettingsForm current={data} />
      ) : error ? (
        <LoadError error={error} onRetry={() => void refetch()} />
      ) : (
        <Loading />
      )}
    </section>
  )
}
