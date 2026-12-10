'use client'

import { Button } from '../../../components/ui/button'
import { CancelForm } from '../../../components/ui/cancel-form'
import { FormDialog } from '../../../components/ui/form-dialog'
import { t } from '../../../i18n/vi'
import { useCancelInvoice } from '../queries'

function CancelInvoiceForm({ id, onDone }: Readonly<{ id: string; onDone: () => void }>) {
  const cancel = useCancelInvoice(id)
  return (
    <CancelForm
      warning={t.salesHistory.cancelWarning}
      confirm={t.salesHistory.cancel}
      cancel={cancel}
      onDone={onDone}
    />
  )
}

/** R5: huỷ hoá đơn đã lưu. Chỉ hiện cho Admin; API cũng chỉ cho Admin. */
export function CancelInvoiceButton({ id }: Readonly<{ id: string }>) {
  return (
    <FormDialog
      title={t.salesHistory.cancel}
      trigger={<Button variant="outline">{t.salesHistory.cancel}</Button>}
    >
      {(close) => <CancelInvoiceForm id={id} onDone={close} />}
    </FormDialog>
  )
}
