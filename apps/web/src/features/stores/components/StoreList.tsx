'use client'

import type { Store, Warehouse } from '@kimhuyhoang/shared'
import { Pencil, Plus } from 'lucide-react'
import { useId } from 'react'
import { PageHeader } from '../../../components/layout/page-header'
import { Badge } from '../../../components/ui/badge'
import { Button } from '../../../components/ui/button'
import { FormDialog } from '../../../components/ui/form-dialog'
import { IconButton } from '../../../components/ui/icon-button'
import { lazyForm } from '../../../components/ui/lazy-form'
import { ToggleActiveButton } from '../../../components/ui/toggle-active-button'
import { LoadError } from '../../../components/ui/load-error'
import { Loading } from '../../../components/ui/loading'
import { t } from '../../../i18n/vi'
import { useStores, useToggleStoreActive, useWarehouses } from '../queries'
import { WarehouseList } from './WarehouseList'

const CreateStoreForm = lazyForm(async () => (await import('./StoreForms')).CreateStoreForm)
const EditStoreForm = lazyForm(async () => (await import('./StoreForms')).EditStoreForm)

function StoreSection({ store, warehouses }: Readonly<{ store: Store; warehouses: Warehouse[] }>) {
  const headingId = useId()
  const { name, code, isActive } = store
  const details = [code, store.address, store.phone].filter(Boolean)

  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-3">
      <div className="flex items-center gap-2">
        <div className="min-w-0 flex-1 break-words">
          <h2 id={headingId} className="flex flex-wrap items-center gap-2 text-base font-semibold">
            {name}
            {!isActive && <Badge>{t.stores.inactive}</Badge>}
          </h2>
          <p className="text-sm text-muted">{details.join(' · ')}</p>
        </div>
        <FormDialog
          title={t.stores.editTitle}
          trigger={<IconButton icon={Pencil} aria-label={t.stores.edit(name)} />}
        >
          {(close) => <EditStoreForm store={store} onDone={close} />}
        </FormDialog>
        <ToggleActiveButton
          target={store}
          label={(isActive ? t.stores.deactivate : t.stores.activate)(name)}
          question={(isActive ? t.stores.deactivateConfirm : t.stores.activateConfirm)(name)}
          useToggle={useToggleStoreActive}
        />
      </div>
      <WarehouseList
        label={t.warehouses.of(name)}
        storeId={store.id}
        warehouses={warehouses}
        canAdd={isActive}
      />
    </section>
  )
}

function Stores() {
  const stores = useStores()
  const warehouses = useWarehouses()

  const error = stores.error ?? warehouses.error
  if (!stores.data || !warehouses.data) {
    const retry = () => void Promise.all([stores.refetch(), warehouses.refetch()])
    return error ? <LoadError error={error} onRetry={retry} /> : <Loading />
  }

  const warehousesOf = (storeId: string | null) => warehouses.data.filter((w) => w.storeId === storeId)

  return (
    <div className="flex flex-col gap-8">
      {stores.data.length === 0 && <p className="text-muted">{t.stores.empty}</p>}
      {stores.data.map((store) => (
        <StoreSection key={store.id} store={store} warehouses={warehousesOf(store.id)} />
      ))}
      <section className="flex flex-col gap-3">
        <h2 className="text-base font-semibold">{t.warehouses.shared}</h2>
        <WarehouseList label={t.warehouses.shared} storeId={null} warehouses={warehousesOf(null)} canAdd />
      </section>
    </div>
  )
}

export function StoreList() {
  return (
    <>
      <PageHeader
        title={t.nav.stores}
        actions={
          <FormDialog
            title={t.stores.addTitle}
            trigger={
              <Button>
                <Plus aria-hidden className="size-4" />
                {t.stores.add}
              </Button>
            }
          >
            {(close) => <CreateStoreForm onDone={close} />}
          </FormDialog>
        }
      />
      <Stores />
    </>
  )
}
