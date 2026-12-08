'use client'

import type { StoreChoices } from '@kimhuyhoang/shared'
import { Button } from '../../../components/ui/button'
import { CenteredCard } from '../../../components/ui/centered-card'
import { ErrorAlert } from '../../../components/ui/error-alert'
import { t } from '../../../i18n/vi'
import { errorMessage } from '../../../lib/api/errors'
import { LogoutButton } from '../../auth/components/LogoutButton'
import { useSelectStore } from '../queries'

export function StorePicker({ stores }: Readonly<{ stores: StoreChoices['items'] }>) {
  const select = useSelectStore()
  return (
    <CenteredCard title={t.stores.pickTitle}>
      <p>{t.stores.pickHint}</p>
      <ul className="flex flex-col gap-2">
        {stores.map((store) => (
          <li key={store.id}>
            <Button
              variant="outline"
              className="w-full justify-between"
              disabled={select.isPending}
              onClick={() => {
                select.mutate(store.id)
              }}
            >
              <span>{store.name}</span>
              <span className="text-ink/60">{store.code}</span>
            </Button>
          </li>
        ))}
      </ul>
      {select.isError && <ErrorAlert message={errorMessage(select.error)} />}
      <LogoutButton />
    </CenteredCard>
  )
}
