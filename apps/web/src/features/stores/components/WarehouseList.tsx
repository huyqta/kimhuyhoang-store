'use client'

import type { Warehouse } from '@kimhuyhoang/shared'
import { Pencil, Star } from 'lucide-react'
import { Button } from '../../../components/ui/button'
import { Confirm } from '../../../components/ui/confirm'
import { FormDialog } from '../../../components/ui/form-dialog'
import { IconButton } from '../../../components/ui/icon-button'
import { ToggleActiveButton } from '../../../components/ui/toggle-active-button'
import { t } from '../../../i18n/vi'
import { useSetDefaultWarehouse, useToggleWarehouseActive } from '../queries'
import { CreateWarehouseForm, EditWarehouseForm } from './WarehouseForms'

function SetDefaultConfirm({ warehouse, onDone }: Readonly<{ warehouse: Warehouse; onDone: () => void }>) {
  return (
    <Confirm
      question={t.warehouses.setDefaultConfirm(warehouse.name)}
      confirmLabel={t.warehouses.setDefaultAction}
      action={useSetDefaultWarehouse(warehouse.id)}
      onDone={onDone}
    />
  )
}

function WarehouseActions({ warehouse }: Readonly<{ warehouse: Warehouse }>) {
  const { name, isActive, isDefaultForStore, storeId } = warehouse
  return (
    <div className="flex shrink-0">
      <FormDialog
        title={t.warehouses.editTitle}
        trigger={<IconButton icon={Pencil} aria-label={t.warehouses.edit(name)} />}
      >
        {(close) => <EditWarehouseForm warehouse={warehouse} onDone={close} />}
      </FormDialog>
      {storeId && isActive && !isDefaultForStore && (
        <FormDialog
          title={t.warehouses.setDefaultTitle}
          trigger={<IconButton icon={Star} aria-label={t.warehouses.setDefault(name)} />}
        >
          {(close) => <SetDefaultConfirm warehouse={warehouse} onDone={close} />}
        </FormDialog>
      )}
      {!isDefaultForStore && (
        <ToggleActiveButton
          target={warehouse}
          label={(isActive ? t.warehouses.deactivate : t.warehouses.activate)(name)}
          question={(isActive ? t.warehouses.deactivateConfirm : t.warehouses.activateConfirm)(name)}
          useToggle={useToggleWarehouseActive}
        />
      )}
    </div>
  )
}

function WarehouseRow({ warehouse }: Readonly<{ warehouse: Warehouse }>) {
  const notes = [
    warehouse.isDefaultForStore && t.warehouses.isDefault,
    warehouse.allowNegativeStock && t.warehouses.negativeAllowed,
    !warehouse.isActive && t.stores.inactive,
    warehouse.address,
  ].filter(Boolean)
  return (
    <li className="flex min-h-14 items-center gap-2 py-1">
      <div className="min-w-0 flex-1 break-words">
        <p className="font-medium">{warehouse.name}</p>
        {notes.length > 0 && <p className="text-sm text-ink/70">{notes.join(' · ')}</p>}
      </div>
      <WarehouseActions warehouse={warehouse} />
    </li>
  )
}

interface WarehouseListProps {
  label: string
  /** `null`: kho tổng. */
  storeId: string | null
  warehouses: Warehouse[]
  canAdd: boolean
}

export function WarehouseList({ label, storeId, warehouses, canAdd }: Readonly<WarehouseListProps>) {
  return (
    <div className="flex flex-col items-start gap-2">
      {warehouses.length === 0 ? (
        <p className="text-sm text-ink/70">{t.warehouses.empty}</p>
      ) : (
        <ul aria-label={label} className="w-full divide-y divide-ink/10 border-y border-ink/10">
          {warehouses.map((warehouse) => (
            <WarehouseRow key={warehouse.id} warehouse={warehouse} />
          ))}
        </ul>
      )}
      {canAdd && (
        <FormDialog
          title={t.warehouses.addTitle}
          trigger={<Button variant="outline">{storeId ? t.warehouses.add : t.warehouses.addShared}</Button>}
        >
          {(close) => <CreateWarehouseForm storeId={storeId} onDone={close} />}
        </FormDialog>
      )}
    </div>
  )
}
