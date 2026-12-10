import { PageHeader } from '../../components/layout/page-header'
import { ChangePasswordForm } from '../../features/auth/components/ChangePasswordForm'
import { t } from '../../i18n/vi'

export default function AccountPage() {
  return (
    <>
      <PageHeader title={t.account.title} />
      <ChangePasswordForm />
    </>
  )
}
