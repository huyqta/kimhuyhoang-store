'use client'

import { CANCEL_REASON_MAX_LENGTH, type CancelDocInput } from '@kimhuyhoang/shared'
import type { UseMutationResult } from '@tanstack/react-query'
import { useState } from 'react'
import { t } from '../../i18n/vi'
import { errorMessage } from '../../lib/api/errors'
import { Button } from './button'
import { ErrorAlert } from './error-alert'
import { TextField } from './text-field'

interface CancelFormProps {
  /** Hậu quả của việc huỷ, nói cho người bấm biết trước. */
  warning: string
  confirm: string
  cancel: UseMutationResult<unknown, Error, CancelDocInput>
  onDone: () => void
}

/** R5: form huỷ chứng từ đã hoàn thành, bắt buộc ghi lý do. */
export function CancelForm({ warning, confirm, cancel, onDone }: Readonly<CancelFormProps>) {
  const [reason, setReason] = useState('')
  const empty = reason.trim() === ''
  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(event) => {
        event.preventDefault()
        if (!empty) cancel.mutate({ reason }, { onSuccess: onDone })
      }}
    >
      <p>{warning}</p>
      <TextField
        label={t.cancelDoc.reason}
        value={reason}
        maxLength={CANCEL_REASON_MAX_LENGTH}
        onChange={(event) => {
          setReason(event.target.value)
        }}
      />
      {cancel.error && <ErrorAlert message={errorMessage(cancel.error)} />}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={onDone}>
          {t.common.cancel}
        </Button>
        <Button type="submit" disabled={empty || cancel.isPending}>
          {confirm}
        </Button>
      </div>
    </form>
  )
}
