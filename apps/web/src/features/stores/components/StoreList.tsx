'use client'

import type { Store, Warehouse } from '@kimhuyhoang/shared'
import { Pencil } from 'lucide-react'
import { useId } from 'react'
import { Button } from '../../../components/ui/button'
import { FormDialog } from '../../../components/ui/form-dialog'
import { IconButton } from '../../../components/ui/icon-button'
import { ToggleActiveButton } from '../../../components/ui/toggle-active-button'
import { LoadError } from '../../../components/ui/load-error'
import { Loading } from '../../../components/ui/loading'
import { t } from '../../../i18n/vi'
import { useStores, useToggleStoreActive, useWarehouses } from '../queries'
import { CreateStoreForm, EditStoreForm } from './StoreForms'
import { WarehouseList } from './WarehouseList'

function StoreSection({ store, warehouses }: Readonly<{ store: Store; warehouses: Warehouse[] }>) {
  const headingId = useId()
  const { name, code, isActive } = store
  const details = [code, !isActive && t.stores.inactive, store.address, store.phone].filter(Boolean)

  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-2">
      <div className="flex items-center gap-2">
        <div className="min-w-0 flex-1 break-words">
          <h2 id={headingId} className="text-lg font-bold">
            {name}
          </h2>
          <p className="text-sm text-ink/70">{details.join(' · ')}</p>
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

export function StoreList() {
  const stores = useStores()
  const warehouses = useWarehouses()

  const error = stores.error ?? warehouses.error
  if (!stores.data || !warehouses.data) {
    const retry = () => void Promise.all([stores.refetch(), warehouses.refetch()])
    return error ? <LoadError error={error} onRetry={retry} /> : <Loading />
  }

  const warehousesOf = (storeId: string | null) => warehouses.data.filter((w) => w.storeId === storeId)

  return (
    <div className="flex max-w-2xl flex-col items-start gap-6">
      <FormDialog title={t.stores.addTitle} trigger={<Button>{t.stores.add}</Button>}>
        {(close) => <CreateStoreForm onDone={close} />}
      </FormDialog>
      {stores.data.length === 0 && <p>{t.stores.empty}</p>}
      <div className="flex w-full flex-col gap-6">
        {stores.data.map((store) => (
          <StoreSection key={store.id} store={store} warehouses={warehousesOf(store.id)} />
        ))}
        <section className="flex flex-col gap-2">
          <h2 className="text-lg font-bold">{t.warehouses.shared}</h2>
          <WarehouseList label={t.warehouses.shared} storeId={null} warehouses={warehousesOf(null)} canAdd />
        </section>
      </div>
    </div>
  )
}
