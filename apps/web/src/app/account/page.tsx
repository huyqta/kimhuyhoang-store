import { ChangePasswordForm } from '../../features/auth/components/ChangePasswordForm'
import { t } from '../../i18n/vi'

export default function AccountPage() {
  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-bold tracking-tight">{t.account.title}</h1>
      <ChangePasswordForm />
    </div>
  )
}
