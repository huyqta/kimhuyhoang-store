'use client'

import type { StoreChoices, User } from '@kimhuyhoang/shared'
import { Badge } from '../../../components/ui/badge'
import { Button } from '../../../components/ui/button'
import { FormDialog } from '../../../components/ui/form-dialog'
import { LoadError } from '../../../components/ui/load-error'
import { Loading } from '../../../components/ui/loading'
import { t } from '../../../i18n/vi'
import { useCurrentUser } from '../../auth/queries'
import { useStoreChoices } from '../../stores/queries'
import { useUsers } from '../queries'
import { UserActions } from './UserActions'
import { CreateUserForm } from './UserForms'

function describeStores(user: User, stores: StoreChoices['items']) {
  if (user.role === 'ADMIN') return t.users.allStores
  const names = stores.filter((store) => user.storeIds.includes(store.id)).map((store) => store.name)
  return names.length > 0 ? names.join(', ') : t.users.unassigned
}

interface UserRowProps {
  user: User
  stores: StoreChoices['items']
  isSelf: boolean
}

function UserRow({ user, stores, isSelf }: Readonly<UserRowProps>) {
  return (
    <li className="flex min-h-16 items-center gap-2 py-2">
      <div className="min-w-0 flex-1 break-words">
        <p className="font-medium">
          {user.fullName}
          {!user.isActive && <Badge className="ml-2">{t.users.locked}</Badge>}
        </p>
        <p className="text-sm text-muted">
          {user.username} · {t.auth.roles[user.role]} · {describeStores(user, stores)}
        </p>
      </div>
      <UserActions user={user} isSelf={isSelf} />
    </li>
  )
}

export function UserList() {
  const { data, error, refetch } = useUsers()
  const stores = useStoreChoices().data?.items ?? []
  const currentUserId = useCurrentUser().data?.id

  if (!data) return error ? <LoadError error={error} onRetry={() => void refetch()} /> : <Loading />

  // Luôn có ít nhất tài khoản đang xem, nên không có trạng thái rỗng.
  return (
    <div className="flex max-w-2xl flex-col items-start gap-3">
      <FormDialog title={t.users.addTitle} trigger={<Button>{t.users.add}</Button>}>
        {(close) => <CreateUserForm onDone={close} />}
      </FormDialog>
      <ul aria-label={t.users.title} className="w-full divide-y divide-line border-y border-line">
        {data.map((user) => (
          <UserRow key={user.id} user={user} stores={stores} isSelf={user.id === currentUserId} />
        ))}
      </ul>
    </div>
  )
}
