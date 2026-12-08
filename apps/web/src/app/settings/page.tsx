import Link from 'next/link'
import { UnderConstruction } from '../../features/shell/components/UnderConstruction'
import { t } from '../../i18n/vi'

export default function SettingsPage() {
  return (
    <>
      <UnderConstruction title={t.nav.settings} />
      <Link href="/settings/users" className="mt-4 inline-flex min-h-11 items-center underline">
        {t.users.title}
      </Link>
    </>
  )
}
