'use client'

import type { Warehouse } from '@kimhuyhoang/shared'
import { Pencil, Plus, Star } from 'lucide-react'
import { type DataColumn, DataTable } from '../../../components/layout/data-table'
import { Badge } from '../../../components/ui/badge'
import { Button } from '../../../components/ui/button'
import { Confirm } from '../../../components/ui/confirm'
import { FormDialog } from '../../../components/ui/form-dialog'
import { IconButton } from '../../../components/ui/icon-button'
import { lazyForm } from '../../../components/ui/lazy-form'
import { ToggleActiveButton } from '../../../components/ui/toggle-active-button'
import { t } from '../../../i18n/vi'
import { useSetDefaultWarehouse, useToggleWarehouseActive } from '../queries'

const CreateWarehouseForm = lazyForm(async () => (await import('./WarehouseForms')).CreateWarehouseForm)
const EditWarehouseForm = lazyForm(async () => (await import('./WarehouseForms')).EditWarehouseForm)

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
    <div className="flex justify-end">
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

function WarehouseStatus({ warehouse }: Readonly<{ warehouse: Warehouse }>) {
  return (
    <div className="flex flex-wrap gap-1">
      {warehouse.isDefaultForStore && <Badge tone="brand">{t.warehouses.isDefault}</Badge>}
      {warehouse.allowNegativeStock && <Badge tone="warning">{t.warehouses.negativeAllowed}</Badge>}
      {!warehouse.isActive && <Badge>{t.stores.inactive}</Badge>}
    </div>
  )
}

const COLUMNS: DataColumn<Warehouse>[] = [
  {
    id: 'name',
    header: t.warehouses.name,
    cell: (warehouse) => <span className="font-medium break-words">{warehouse.name}</span>,
    fixed: true,
    priority: true,
  },
  { id: 'status', header: t.table.status, cell: (warehouse) => <WarehouseStatus warehouse={warehouse} /> },
  { id: 'address', header: t.table.address, cell: (warehouse) => warehouse.address },
  {
    id: 'actions',
    header: t.table.actions,
    cell: (warehouse) => <WarehouseActions warehouse={warehouse} />,
    fixed: true,
  },
]

interface WarehouseListProps {
  label: string
  /** `null`: kho tổng. */
  storeId: string | null
  warehouses: Warehouse[]
  canAdd: boolean
}

export function WarehouseList({ label, storeId, warehouses, canAdd }: Readonly<WarehouseListProps>) {
  return (
    <DataTable
      storageKey="warehouses"
      label={label}
      columns={COLUMNS}
      rows={warehouses}
      getRowId={(warehouse) => warehouse.id}
      emptyText={t.warehouses.empty}
      complete
      toolbar={
        canAdd && (
          <FormDialog
            title={t.warehouses.addTitle}
            trigger={
              <Button variant="outline">
                <Plus aria-hidden className="size-4" />
                {storeId ? t.warehouses.add : t.warehouses.addShared}
              </Button>
            }
          >
            {(close) => <CreateWarehouseForm storeId={storeId} onDone={close} />}
          </FormDialog>
        )
      }
    />
  )
}
