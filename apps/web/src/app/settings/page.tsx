import Link from 'next/link'
import { DebtSettings } from '../../features/settings/components/DebtSettings'
import { t } from '../../i18n/vi'

export default function SettingsPage() {
  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-bold tracking-tight">{t.nav.settings}</h1>
      <Link href="/settings/users" className="inline-flex min-h-11 items-center self-start underline">
        {t.users.title}
      </Link>
      <DebtSettings />
    </div>
  )
}
