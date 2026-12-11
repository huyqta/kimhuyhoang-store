import { KeyRound, Users } from 'lucide-react'
import Link from 'next/link'
import { PageHeader } from '../../components/layout/page-header'
import { buttonClass } from '../../components/ui/button'
import { DebtSettings } from '../../features/settings/components/DebtSettings'
import { t } from '../../i18n/vi'

export default function SettingsPage() {
  return (
    <>
      <PageHeader
        title={t.nav.settings}
        actions={
          <>
            <Link href="/settings/api-tokens/" className={buttonClass('outline')}>
              <KeyRound aria-hidden className="size-4" />
              {t.apiTokens.title}
            </Link>
            <Link href="/settings/users/" className={buttonClass('outline')}>
              <Users aria-hidden className="size-4" />
              {t.users.title}
            </Link>
          </>
        }
      />
      <DebtSettings />
    </>
  )
}
