'use client'

import type { UserProfile } from '@kimhuyhoang/shared'
import { useController, useFormContext, useWatch } from 'react-hook-form'
import { LoadError } from '../../../components/ui/load-error'
import { Loading } from '../../../components/ui/loading'
import { SelectField } from '../../../components/ui/select-field'
import { TextField } from '../../../components/ui/text-field'
import { t } from '../../../i18n/vi'
import { useStoreChoices } from '../../stores/queries'

/** Không dùng `register`: khi chỉ có một ô chọn, nó cho ra chuỗi thay vì mảng. */
function StoreCheckboxes() {
  const { field } = useController<UserProfile, 'storeIds'>({ name: 'storeIds' })
  const { data, error, refetch } = useStoreChoices()
  const selected = field.value

  if (!data) return error ? <LoadError error={error} onRetry={() => void refetch()} /> : <Loading />
  return (
    <fieldset className="flex flex-col gap-1">
      <legend className="text-sm font-medium">{t.users.stores}</legend>
      {data.items.length === 0 && <p className="text-sm text-ink/70">{t.users.noStoreToAssign}</p>}
      {data.items.map((store) => (
        <label key={store.id} className="flex min-h-11 items-center gap-3">
          <input
            type="checkbox"
            className="size-5 accent-accent"
            checked={selected.includes(store.id)}
            onChange={(event) => {
              field.onChange(
                event.target.checked ? [...selected, store.id] : selected.filter((id) => id !== store.id),
              )
            }}
          />
          {store.name}
        </label>
      ))}
    </fieldset>
  )
}

/** Phần chung của form thêm và sửa. `isSelf`: Admin không đổi vai trò của chính mình. */
export function ProfileFields({ isSelf = false }: Readonly<{ isSelf?: boolean }>) {
  const { register, formState } = useFormContext<UserProfile>()
  const role = useWatch<UserProfile, 'role'>({ name: 'role' })

  return (
    <>
      <TextField
        label={t.users.fullName}
        autoComplete="off"
        error={formState.errors.fullName && t.users.fullNameInvalid}
        {...register('fullName')}
      />
      {!isSelf && (
        <SelectField label={t.users.role} {...register('role')}>
          <option value="USER">{t.auth.roles.USER}</option>
          <option value="ADMIN">{t.auth.roles.ADMIN}</option>
        </SelectField>
      )}
      {role === 'ADMIN' ? <p className="text-sm text-ink/70">{t.users.adminSeesAll}</p> : <StoreCheckboxes />}
    </>
  )
}
