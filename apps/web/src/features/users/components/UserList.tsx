'use client'

import type { StoreChoices, User } from '@kimhuyhoang/shared'
import { Plus } from 'lucide-react'
import { useMemo } from 'react'
import { type DataColumn, DataTable } from '../../../components/layout/data-table'
import { PageHeader } from '../../../components/layout/page-header'
import { Badge } from '../../../components/ui/badge'
import { Button } from '../../../components/ui/button'
import { FormDialog } from '../../../components/ui/form-dialog'
import { lazyForm } from '../../../components/ui/lazy-form'
import { t } from '../../../i18n/vi'
import { useCurrentUser } from '../../auth/queries'
import { useStoreChoices } from '../../stores/queries'
import { useUsers } from '../queries'
import { UserActions } from './UserActions'

const CreateUserForm = lazyForm(async () => (await import('./UserForms')).CreateUserForm)

function describeStores(user: User, stores: StoreChoices['items']) {
  if (user.role === 'ADMIN') return t.users.allStores
  const names = stores.filter((store) => user.storeIds.includes(store.id)).map((store) => store.name)
  return names.length > 0 ? names.join(', ') : t.users.unassigned
}

function userColumns(stores: StoreChoices['items'], currentUserId: string | undefined): DataColumn<User>[] {
  return [
    {
      id: 'account',
      header: t.users.columns.account,
      cell: (user) => (
        <div className="min-w-40">
          <p className="font-medium break-words">{user.fullName}</p>
          <p className="text-xs text-muted">{user.username}</p>
        </div>
      ),
      sortValue: (user) => user.fullName,
      fixed: true,
      priority: true,
    },
    {
      id: 'role',
      header: t.users.columns.role,
      cell: (user) => t.auth.roles[user.role],
      facet: (user) => t.auth.roles[user.role],
    },
    { id: 'stores', header: t.users.columns.stores, cell: (user) => describeStores(user, stores) },
    {
      id: 'status',
      header: t.table.status,
      cell: (user) => (user.isActive ? null : <Badge>{t.users.locked}</Badge>),
    },
    {
      id: 'actions',
      header: t.table.actions,
      cell: (user) => <UserActions user={user} isSelf={user.id === currentUserId} />,
      fixed: true,
    },
  ]
}

export function UserList() {
  const { data, error, refetch } = useUsers()
  const stores = useStoreChoices().data?.items
  const currentUserId = useCurrentUser().data?.id
  const columns = useMemo(() => userColumns(stores ?? [], currentUserId), [stores, currentUserId])

  return (
    <>
      <PageHeader
        title={t.users.title}
        parent={{ href: '/settings/', label: t.users.backToSettings }}
        actions={
          <FormDialog
            title={t.users.addTitle}
            trigger={
              <Button>
                <Plus aria-hidden className="size-4" />
                {t.users.add}
              </Button>
            }
          >
            {(close) => <CreateUserForm onDone={close} />}
          </FormDialog>
        }
      />
      <DataTable
        storageKey="users"
        label={t.users.title}
        columns={columns}
        rows={data}
        getRowId={(user) => user.id}
        error={error}
        onRetry={() => void refetch()}
        emptyText={t.users.empty}
        complete
      />
    </>
  )
}
