'use client'

import { type ApiToken, type ApiTokenStatus, formatVnDate, formatVnDateTime } from '@kimhuyhoang/shared'
import { Ban, Plus } from 'lucide-react'
import { type DataColumn, DataTable } from '../../../components/layout/data-table'
import { PageHeader } from '../../../components/layout/page-header'
import { Badge } from '../../../components/ui/badge'
import { Button } from '../../../components/ui/button'
import { Confirm } from '../../../components/ui/confirm'
import { FormDialog } from '../../../components/ui/form-dialog'
import { IconButton } from '../../../components/ui/icon-button'
import { lazyForm } from '../../../components/ui/lazy-form'
import { t } from '../../../i18n/vi'
import { useApiTokens, useRevokeApiToken } from '../queries'

const CreateApiTokenForm = lazyForm(async () => (await import('./CreateApiTokenForm')).CreateApiTokenForm)

const STATUS_TONES = {
  ACTIVE: 'success',
  EXPIRED: 'warning',
  REVOKED: 'neutral',
  DISABLED: 'warning',
} as const satisfies Record<ApiTokenStatus, string>

function RevokeConfirm({ token, onDone }: Readonly<{ token: ApiToken; onDone: () => void }>) {
  return (
    <Confirm
      question={t.apiTokens.revokeConfirm(token.name)}
      confirmLabel={t.apiTokens.revokeAction}
      action={useRevokeApiToken(token.id)}
      onDone={onDone}
    />
  )
}

const columns: DataColumn<ApiToken>[] = [
  {
    id: 'name',
    header: t.apiTokens.token,
    cell: (token) => (
      <div className="min-w-40">
        <p className="font-medium break-words">{token.name}</p>
        <p className="text-xs text-muted">
          {t.apiTokens.createdBy(token.createdByName, formatVnDateTime(token.createdAt))}
        </p>
      </div>
    ),
    sortValue: (token) => token.name,
    fixed: true,
    priority: true,
  },
  {
    id: 'store',
    header: t.users.columns.stores,
    cell: (token) => token.storeName,
    facet: (token) => token.storeName,
  },
  {
    id: 'scopes',
    header: t.apiTokens.scopes,
    cell: (token) => (
      <div className="flex min-w-40 flex-wrap gap-1">
        {token.scopes.map((scope) => (
          <Badge key={scope}>{scope}</Badge>
        ))}
      </div>
    ),
  },
  {
    id: 'lastUsed',
    header: t.apiTokens.columns.lastUsed,
    cell: (token) => (token.lastUsedAt === null ? t.apiTokens.neverUsed : formatVnDateTime(token.lastUsedAt)),
    sortValue: (token) => token.lastUsedAt ?? 0,
  },
  {
    id: 'expires',
    header: t.apiTokens.columns.expires,
    cell: (token) => (token.expiresAt === null ? t.apiTokens.never : formatVnDate(token.expiresAt)),
  },
  {
    id: 'status',
    header: t.table.status,
    cell: (token) => <Badge tone={STATUS_TONES[token.status]}>{t.apiTokens.status[token.status]}</Badge>,
    facet: (token) => t.apiTokens.status[token.status],
    priority: true,
  },
  {
    id: 'actions',
    header: t.table.actions,
    cell: (token) =>
      token.status !== 'REVOKED' && (
        <FormDialog
          title={t.apiTokens.revokeAction}
          trigger={<IconButton icon={Ban} aria-label={t.apiTokens.revoke(token.name)} />}
        >
          {(close) => <RevokeConfirm token={token} onDone={close} />}
        </FormDialog>
      ),
    fixed: true,
  },
]

export function ApiTokenList() {
  const { data, error, refetch } = useApiTokens()

  return (
    <>
      <PageHeader
        title={t.apiTokens.title}
        parent={{ href: '/settings/', label: t.users.backToSettings }}
        actions={
          <FormDialog
            title={t.apiTokens.add}
            trigger={
              <Button>
                <Plus aria-hidden className="size-4" />
                {t.apiTokens.add}
              </Button>
            }
          >
            {(close, hold) => <CreateApiTokenForm onDone={close} hold={hold} />}
          </FormDialog>
        }
      />
      <DataTable
        storageKey="api-tokens"
        label={t.apiTokens.title}
        columns={columns}
        rows={data}
        getRowId={(token) => token.id}
        error={error}
        onRetry={() => void refetch()}
        emptyText={t.apiTokens.empty}
        complete
      />
    </>
  )
}
