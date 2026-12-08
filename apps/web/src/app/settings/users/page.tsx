import Link from 'next/link'
import { UserList } from '../../../features/users/components/UserList'
import { t } from '../../../i18n/vi'

export default function UsersPage() {
  return (
    <div className="flex flex-col gap-4">
      <Link href="/settings" className="self-start text-sm underline">
        {t.users.backToSettings}
      </Link>
      <h1 className="text-2xl font-bold tracking-tight">{t.users.title}</h1>
      <UserList />
    </div>
  )
}
