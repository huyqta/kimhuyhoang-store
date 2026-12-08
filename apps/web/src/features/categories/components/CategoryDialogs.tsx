'use client'

import type { CategoryInput, CategoryRow } from '@kimhuyhoang/shared'
import type { ReactElement } from 'react'
import { Confirm } from '../../../components/ui/confirm'
import { FormDialog } from '../../../components/ui/form-dialog'
import { t } from '../../../i18n/vi'
import { useDeleteCategory } from '../queries'
import { CategoryForm } from './CategoryForm'

interface CategoryFormDialogProps {
  id?: string
  initial: CategoryInput
  rows: CategoryRow[]
  trigger: ReactElement
}

export function CategoryFormDialog({ trigger, ...form }: Readonly<CategoryFormDialogProps>) {
  return (
    <FormDialog title={form.id ? t.categories.editTitle : t.categories.addTitle} trigger={trigger}>
      {(close) => <CategoryForm {...form} onDone={close} />}
    </FormDialog>
  )
}

function DeleteConfirm({ row, onDone }: Readonly<{ row: CategoryRow; onDone: () => void }>) {
  const remove = useDeleteCategory(row.id)
  return (
    <Confirm
      question={t.categories.removeConfirm(row.name)}
      confirmLabel={t.common.delete}
      action={remove}
      onDone={onDone}
    />
  )
}

export function DeleteCategoryDialog({
  row,
  trigger,
}: Readonly<{ row: CategoryRow; trigger: ReactElement }>) {
  return (
    <FormDialog title={t.categories.removeTitle} trigger={trigger}>
      {(close) => <DeleteConfirm row={row} onDone={close} />}
    </FormDialog>
  )
}
