'use client'

import type { ReactNode } from 'react'
import { FormProvider, type FieldValues, type UseFormReturn } from 'react-hook-form'
import { t } from '../../i18n/vi'
import { errorMessage } from '../../lib/api/errors'
import { Button } from './button'
import { ErrorAlert } from './error-alert'
import { notifySuccess } from './toast'

interface FormShellProps<Values extends FieldValues> {
  form: UseFormReturn<Values>
  save: {
    mutate: (values: Values, options: { onSuccess: () => void }) => void
    isPending: boolean
    error: Error | null
  }
  onDone: () => void
  /** Chữ trên nút gửi, khi cần nói rõ nút lưu phần nào. */
  submitLabel?: string
  children: ReactNode
}

/** Form trong hộp thoại: các ô nhập, lỗi từ API và nút Lưu. */
export function FormShell<Values extends FieldValues>({
  form,
  save,
  onDone,
  submitLabel = t.common.save,
  children,
}: Readonly<FormShellProps<Values>>) {
  return (
    <FormProvider {...form}>
      <form
        noValidate
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          void form.handleSubmit((values) => {
            save.mutate(values, {
              onSuccess: () => {
                notifySuccess(t.common.savedToast)
                onDone()
              },
            })
          })(event)
        }}
      >
        {children}
        {save.error && <ErrorAlert message={errorMessage(save.error)} />}
        <Button type="submit" disabled={save.isPending} className="self-end">
          {save.isPending ? t.common.saving : submitLabel}
        </Button>
      </form>
    </FormProvider>
  )
}
