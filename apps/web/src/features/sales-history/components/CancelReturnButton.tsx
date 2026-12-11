'use client'

import { Button } from '../../../components/ui/button'
import { CancelForm } from '../../../components/ui/cancel-form'
import { FormDialog } from '../../../components/ui/form-dialog'
import { t } from '../../../i18n/vi'
import { useCancelSaleReturn } from '../queries'

function CancelReturnForm({ id, onDone }: Readonly<{ id: string; onDone: () => void }>) {
  const cancel = useCancelSaleReturn(id)
  return (
    <CancelForm
      warning={t.salesHistory.cancelReturnWarning}
      confirm={t.salesHistory.cancelReturn}
      cancel={cancel}
      onDone={onDone}
    />
  )
}

/** R5: huỷ phiếu trả đã lưu. Chỉ hiện cho Admin; API cũng chỉ cho Admin. */
export function CancelReturnButton({ id, docNo }: Readonly<{ id: string; docNo: string }>) {
  return (
    <FormDialog
      title={t.salesHistory.cancelReturn}
      trigger={
        <Button
          variant="outline"
          size="sm"
          className="self-start"
          aria-label={t.salesHistory.cancelReturnOf(docNo)}
        >
          {t.salesHistory.cancelReturn}
        </Button>
      }
    >
      {(close) => <CancelReturnForm id={id} onDone={close} />}
    </FormDialog>
  )
}
