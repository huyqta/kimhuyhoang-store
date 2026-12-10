import { PageHeader } from '../../../components/layout/page-header'
import { UserList } from '../../../features/users/components/UserList'
import { t } from '../../../i18n/vi'

export default function UsersPage() {
  return (
    <>
      <PageHeader title={t.users.title} parent={{ href: '/settings/', label: t.users.backToSettings }} />
      <UserList />
    </>
  )
}
