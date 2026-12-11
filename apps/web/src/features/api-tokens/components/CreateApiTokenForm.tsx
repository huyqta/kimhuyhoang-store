'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { API_SCOPES, CreateApiTokenInput } from '@kimhuyhoang/shared'
import { useController, useForm, useFormContext } from 'react-hook-form'
import { FormShell } from '../../../components/ui/form-shell'
import { SelectField } from '../../../components/ui/select-field'
import { TextField } from '../../../components/ui/text-field'
import { t } from '../../../i18n/vi'
import { useStoreChoices } from '../../stores/queries'
import { useCreateApiToken } from '../queries'
import { IssuedToken } from './IssuedToken'

const EXPIRY_DAYS = [30, 90, 365]
const DEFAULT_EXPIRY_DAYS = 90

function ScopeCheckboxes() {
  const { field, fieldState } = useController<CreateApiTokenInput, 'scopes'>({ name: 'scopes' })
  const selected = field.value

  return (
    <fieldset className="flex flex-col gap-1">
      <legend className="text-sm font-medium">{t.apiTokens.scopes}</legend>
      {API_SCOPES.map((scope) => (
        <label key={scope} className="flex min-h-11 items-center gap-3">
          <input
            type="checkbox"
            className="size-5 accent-brand"
            checked={selected.includes(scope)}
            onChange={(event) => {
              field.onChange(
                event.target.checked ? [...selected, scope] : selected.filter((item) => item !== scope),
              )
            }}
          />
          {t.apiTokens.scopeLabels[scope]}
        </label>
      ))}
      {fieldState.error && <p className="text-xs font-medium text-danger">{t.apiTokens.scopesInvalid}</p>}
    </fieldset>
  )
}

function StoreSelect() {
  const { register, formState } = useFormContext<CreateApiTokenInput>()
  const stores = useStoreChoices().data?.items ?? []

  return (
    <div className="flex flex-col gap-1.5">
      <SelectField label={t.users.columns.stores} {...register('storeId')}>
        <option value="">{t.apiTokens.pickStore}</option>
        {stores.map((store) => (
          <option key={store.id} value={store.id}>
            {store.name}
          </option>
        ))}
      </SelectField>
      {formState.errors.storeId && <p className="text-xs font-medium text-danger">{t.apiTokens.pickStore}</p>}
    </div>
  )
}

/**
 * Hộp thoại không đóng được từ lúc gửi cho tới khi người dùng đã xem token: đóng giữa chừng thì
 * server vẫn tạo token nhưng không ai thấy nó nữa (R14).
 */
export function CreateApiTokenForm({
  onDone,
  hold,
}: Readonly<{ onDone: () => void; hold: (held: boolean) => void }>) {
  const create = useCreateApiToken()
  const form = useForm<CreateApiTokenInput>({
    resolver: zodResolver(CreateApiTokenInput),
    defaultValues: { name: '', storeId: '', scopes: [], expiresInDays: DEFAULT_EXPIRY_DAYS },
  })
  const save = {
    isPending: create.isPending,
    error: create.error,
    mutate: (values: CreateApiTokenInput, { onSuccess }: { onSuccess: () => void }) => {
      hold(true)
      create.mutate(values, {
        onSuccess,
        onError: () => {
          hold(false)
        },
      })
    },
  }

  if (create.data) {
    return (
      <IssuedToken
        token={create.data.token}
        onClose={() => {
          hold(false)
          onDone()
        }}
      />
    )
  }
  return (
    // `onDone` để trống: tạo xong hộp thoại ở lại để hiện token.
    <FormShell form={form} save={save} onDone={() => undefined}>
      <TextField
        label={t.apiTokens.name}
        autoComplete="off"
        error={form.formState.errors.name && t.apiTokens.nameInvalid}
        {...form.register('name')}
      />
      <StoreSelect />
      <ScopeCheckboxes />
      <SelectField
        label={t.apiTokens.expiry}
        {...form.register('expiresInDays', {
          setValueAs: (value) => (value === '' ? null : Number(value)),
        })}
      >
        {EXPIRY_DAYS.map((days) => (
          <option key={days} value={days}>
            {t.apiTokens.days(days)}
          </option>
        ))}
        <option value="">{t.apiTokens.never}</option>
      </SelectField>
    </FormShell>
  )
}
