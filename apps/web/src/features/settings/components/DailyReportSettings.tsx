'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { Settings } from '@kimhuyhoang/shared'
import { useForm } from 'react-hook-form'
import { FormShell } from '../../../components/ui/form-shell'
import { SelectField } from '../../../components/ui/select-field'
import { t } from '../../../i18n/vi'
import { useSaveSettings } from '../queries'
import { SettingsCard } from './SettingsCard'

const ReportForm = Settings.pick({ dailyReportHour: true })
type ReportForm = Pick<Settings, 'dailyReportHour'>

const HOURS = Array.from({ length: 24 }, (_, hour) => hour)

function DailyReportForm({ current }: Readonly<{ current: Settings }>) {
  const save = useSaveSettings()
  const form = useForm<ReportForm>({
    resolver: zodResolver(ReportForm),
    defaultValues: { dailyReportHour: current.dailyReportHour },
  })

  return (
    <FormShell form={form} save={save} onDone={() => undefined} submitLabel={t.settings.saveReportHour}>
      <SelectField
        label={t.settings.dailyReportHour}
        {...form.register('dailyReportHour', { valueAsNumber: true })}
      >
        {HOURS.map((hour) => (
          <option key={hour} value={hour}>
            {t.settings.hourOption(hour)}
          </option>
        ))}
      </SelectField>
      <p className="text-xs text-muted">{t.settings.dailyReportHint}</p>
    </FormShell>
  )
}

export function DailyReportSettings() {
  return (
    <SettingsCard title={t.settings.telegramTitle}>
      {(current) => <DailyReportForm current={current} />}
    </SettingsCard>
  )
}
