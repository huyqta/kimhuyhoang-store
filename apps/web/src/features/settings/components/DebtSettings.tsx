'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { Settings } from '@kimhuyhoang/shared'
import { useController, useForm } from 'react-hook-form'
import { FormShell } from '../../../components/ui/form-shell'
import { MoneyInput } from '../../../components/ui/number-input'
import { t } from '../../../i18n/vi'
import { useSaveSettings } from '../queries'
import { SettingsCard } from './SettingsCard'

const DebtForm = Settings.pick({ defaultDebtLimit: true })
type DebtForm = Pick<Settings, 'defaultDebtLimit'>

function DebtSettingsForm({ current }: Readonly<{ current: Settings }>) {
  const save = useSaveSettings()
  const form = useForm<DebtForm>({
    resolver: zodResolver(DebtForm),
    defaultValues: { defaultDebtLimit: current.defaultDebtLimit },
  })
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
      />
      <p className="text-xs text-muted">{t.settings.defaultDebtLimitHint}</p>
    </FormShell>
  )
}

export function DebtSettings() {
  return (
    <SettingsCard title={t.settings.debtTitle}>
      {(current) => <DebtSettingsForm current={current} />}
    </SettingsCard>
  )
}
