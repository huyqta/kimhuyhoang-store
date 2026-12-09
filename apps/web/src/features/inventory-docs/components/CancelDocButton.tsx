'use client'

import { CANCEL_REASON_MAX_LENGTH } from '@kimhuyhoang/shared'
import { useState } from 'react'
import { Button } from '../../../components/ui/button'
import { ErrorAlert } from '../../../components/ui/error-alert'
import { FormDialog } from '../../../components/ui/form-dialog'
import { TextField } from '../../../components/ui/text-field'
import { t } from '../../../i18n/vi'
import { errorMessage } from '../../../lib/api/errors'
import { useCancelInventoryDoc } from '../cancel-queries'

function CancelForm({ id, onDone }: Readonly<{ id: string; onDone: () => void }>) {
  const [reason, setReason] = useState('')
  const cancel = useCancelInventoryDoc(id)
  const empty = reason.trim() === ''
  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(event) => {
        event.preventDefault()
        if (!empty) cancel.mutate({ reason }, { onSuccess: onDone })
      }}
    >
      <p>{t.cancelDoc.warning}</p>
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
          {t.cancelDoc.confirm}
        </Button>
      </div>
    </form>
  )
}

/** R5: nút huỷ phiếu đã hoàn thành. Chỉ Admin vào được trang phiếu kho; API cũng chỉ cho Admin. */
export function CancelDocButton({ id, status }: Readonly<{ id: string; status: string }>) {
  if (status !== 'DONE') return null
  return (
    <FormDialog title={t.cancelDoc.title} trigger={<Button variant="outline">{t.cancelDoc.title}</Button>}>
      {(close) => <CancelForm id={id} onDone={close} />}
    </FormDialog>
  )
}
