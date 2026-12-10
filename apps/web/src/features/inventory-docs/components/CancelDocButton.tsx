'use client'

import { Button } from '../../../components/ui/button'
import { CancelForm } from '../../../components/ui/cancel-form'
import { FormDialog } from '../../../components/ui/form-dialog'
import { t } from '../../../i18n/vi'
import { useCancelInventoryDoc } from '../cancel-queries'

function CancelDocForm({ id, onDone }: Readonly<{ id: string; onDone: () => void }>) {
  const cancel = useCancelInventoryDoc(id)
  return (
    <CancelForm warning={t.cancelDoc.warning} confirm={t.cancelDoc.confirm} cancel={cancel} onDone={onDone} />
  )
}

/** R5: nút huỷ phiếu đã hoàn thành. Chỉ Admin vào được trang phiếu kho; API cũng chỉ cho Admin. */
export function CancelDocButton({ id, status }: Readonly<{ id: string; status: string }>) {
  if (status !== 'DONE') return null
  return (
    <FormDialog title={t.cancelDoc.title} trigger={<Button variant="outline">{t.cancelDoc.title}</Button>}>
      {(close) => <CancelDocForm id={id} onDone={close} />}
    </FormDialog>
  )
}
