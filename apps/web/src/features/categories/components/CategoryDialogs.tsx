'use client'

import type { CategoryInput, CategoryRow } from '@kimhuyhoang/shared'
import { useState, type ReactElement, type ReactNode } from 'react'
import { Button } from '../../../components/ui/button'
import { ErrorAlert } from '../../../components/ui/error-alert'
import { Sheet } from '../../../components/ui/sheet'
import { t } from '../../../i18n/vi'
import { errorMessage } from '../../../lib/api/errors'
import { useDeleteCategory } from '../queries'
import { CategoryForm } from './CategoryForm'

interface DialogProps {
  title: string
  trigger: ReactElement
  children: (close: () => void) => ReactNode
}

/** Nội dung được dựng lại mỗi lần mở, nên form và lỗi cũ không còn. */
function Dialog({ title, trigger, children }: Readonly<DialogProps>) {
  const [open, setOpen] = useState(false)
  return (
    <Sheet title={title} trigger={trigger} placement="center" open={open} onOpenChange={setOpen}>
      {children(() => {
        setOpen(false)
      })}
    </Sheet>
  )
}

interface CategoryFormDialogProps {
  id?: string
  initial: CategoryInput
  rows: CategoryRow[]
  trigger: ReactElement
}

export function CategoryFormDialog({ trigger, ...form }: Readonly<CategoryFormDialogProps>) {
  return (
    <Dialog title={form.id ? t.categories.editTitle : t.categories.addTitle} trigger={trigger}>
      {(close) => <CategoryForm {...form} onDone={close} />}
    </Dialog>
  )
}

function DeleteConfirm({ row, onDone }: Readonly<{ row: CategoryRow; onDone: () => void }>) {
  const remove = useDeleteCategory(row.id)
  return (
    <>
      <p>{t.categories.removeConfirm(row.name)}</p>
      {remove.isError && <ErrorAlert message={errorMessage(remove.error)} />}
      <div className="flex justify-end gap-2">
        <Button variant="outline" onClick={onDone}>
          {t.common.cancel}
        </Button>
        <Button
          disabled={remove.isPending}
          onClick={() => {
            remove.mutate(undefined, { onSuccess: onDone })
          }}
        >
          {t.common.delete}
        </Button>
      </div>
    </>
  )
}

export function DeleteCategoryDialog({
  row,
  trigger,
}: Readonly<{ row: CategoryRow; trigger: ReactElement }>) {
  return (
    <Dialog title={t.categories.removeTitle} trigger={trigger}>
      {(close) => <DeleteConfirm row={row} onDone={close} />}
    </Dialog>
  )
}
