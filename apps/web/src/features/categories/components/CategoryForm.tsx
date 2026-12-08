'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { CategoryInput, type CategoryRow, withoutSubtree } from '@kimhuyhoang/shared'
import { useForm } from 'react-hook-form'
import { Button } from '../../../components/ui/button'
import { ErrorAlert } from '../../../components/ui/error-alert'
import { SelectField } from '../../../components/ui/select-field'
import { TextField } from '../../../components/ui/text-field'
import { t } from '../../../i18n/vi'
import { errorMessage } from '../../../lib/api/errors'
import { useSaveCategory } from '../queries'

interface CategoryFormProps {
  /** Có `id` là sửa nhóm đó. */
  id?: string
  initial: CategoryInput
  rows: CategoryRow[]
  onDone: () => void
}

/** Ký tự trắng không ngắt: trình duyệt giữ nguyên trong `<option>`. */
const INDENT = '   '

export function CategoryForm({ id, initial, rows, onDone }: Readonly<CategoryFormProps>) {
  const save = useSaveCategory(id)
  const { register, handleSubmit, formState } = useForm<CategoryInput>({
    resolver: zodResolver(CategoryInput),
    defaultValues: initial,
  })
  const parents = id ? withoutSubtree(rows, id) : rows

  return (
    <form
      noValidate
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        void handleSubmit((values) => {
          save.mutate(values, { onSuccess: onDone })
        })(event)
      }}
    >
      <TextField
        label={t.categories.name}
        autoComplete="off"
        error={formState.errors.name && t.categories.nameInvalid}
        {...register('name')}
      />
      <SelectField
        label={t.categories.parent}
        {...register('parentId', { setValueAs: (value: string | null) => (value === '' ? null : value) })}
      >
        <option value="">{t.categories.noParent}</option>
        {parents.map((row) => (
          <option key={row.id} value={row.id}>
            {INDENT.repeat(row.depth) + row.name}
          </option>
        ))}
      </SelectField>
      {save.isError && <ErrorAlert message={errorMessage(save.error)} />}
      <Button type="submit" disabled={save.isPending}>
        {save.isPending ? t.common.saving : t.common.save}
      </Button>
    </form>
  )
}
