'use client'

import { type CategoryRow, flattenCategoryTree } from '@kimhuyhoang/shared'
import { Pencil, Plus, Trash2 } from 'lucide-react'
import type { ComponentProps } from 'react'
import { Button } from '../../../components/ui/button'
import { ErrorAlert } from '../../../components/ui/error-alert'
import { Loading } from '../../../components/ui/loading'
import { t } from '../../../i18n/vi'
import { errorMessage } from '../../../lib/api/errors'
import { useCurrentUser } from '../../auth/queries'
import { useCategories } from '../queries'
import { CategoryFormDialog, DeleteCategoryDialog } from './CategoryDialogs'

/** Cây sâu hơn mức này không thụt thêm, để còn chỗ cho tên trên điện thoại. */
const MAX_INDENT_LEVEL = 6

function IconButton({ icon: Icon, ...props }: ComponentProps<'button'> & { icon: typeof Plus }) {
  return (
    <Button variant="ghost" className="min-w-11 px-0" {...props}>
      <Icon aria-hidden className="size-5" />
    </Button>
  )
}

function RowActions({ row, rows }: Readonly<{ row: CategoryRow; rows: CategoryRow[] }>) {
  return (
    <div className="flex shrink-0">
      <CategoryFormDialog
        rows={rows}
        initial={{ name: '', parentId: row.id }}
        trigger={<IconButton icon={Plus} aria-label={t.categories.addChild(row.name)} />}
      />
      <CategoryFormDialog
        id={row.id}
        rows={rows}
        initial={{ name: row.name, parentId: row.parentId }}
        trigger={<IconButton icon={Pencil} aria-label={t.categories.edit(row.name)} />}
      />
      <DeleteCategoryDialog
        row={row}
        trigger={<IconButton icon={Trash2} aria-label={t.categories.remove(row.name)} />}
      />
    </div>
  )
}

/** Danh sách thụt lề theo cấp. Admin thêm, sửa, xoá; nhân viên chỉ xem. */
export function CategoryList() {
  const { data, error, refetch } = useCategories()
  const canEdit = useCurrentUser().data?.role === 'ADMIN'

  if (!data) {
    if (!error) return <Loading />
    return (
      <div className="flex flex-col items-start gap-3">
        <ErrorAlert message={errorMessage(error)} />
        <Button onClick={() => void refetch()}>{t.common.retry}</Button>
      </div>
    )
  }
  const rows = flattenCategoryTree(data)

  return (
    <div className="flex max-w-2xl flex-col items-start gap-3">
      {canEdit && (
        <CategoryFormDialog
          rows={rows}
          initial={{ name: '', parentId: null }}
          trigger={<Button>{t.categories.add}</Button>}
        />
      )}
      {rows.length === 0 ? (
        <p className="text-ink/70">{t.categories.empty}</p>
      ) : (
        <ul aria-label={t.categories.title} className="w-full divide-y divide-ink/10 border-y border-ink/10">
          {rows.map((row) => (
            <li key={row.id} aria-level={row.depth + 1} className="flex min-h-12 items-center gap-2">
              <span
                className="min-w-0 flex-1 break-words"
                style={{ paddingInlineStart: `${String(Math.min(row.depth, MAX_INDENT_LEVEL) * 1.5)}rem` }}
              >
                {row.name}
              </span>
              {canEdit && <RowActions row={row} rows={rows} />}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
