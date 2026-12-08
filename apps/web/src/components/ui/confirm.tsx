import { t } from '../../i18n/vi'
import { errorMessage } from '../../lib/api/errors'
import { Button } from './button'
import { ErrorAlert } from './error-alert'

interface ConfirmProps {
  question: string
  confirmLabel: string
  action: {
    mutate: (variables: undefined, options: { onSuccess: () => void }) => void
    isPending: boolean
    error: Error | null
  }
  onDone: () => void
}

/** Nội dung hộp thoại hỏi lại trước một thao tác; lỗi hiện tại chỗ và giữ hộp thoại. */
export function Confirm({ question, confirmLabel, action, onDone }: Readonly<ConfirmProps>) {
  return (
    <>
      <p>{question}</p>
      {action.error && <ErrorAlert message={errorMessage(action.error)} />}
      <div className="flex justify-end gap-2">
        <Button variant="outline" onClick={onDone}>
          {t.common.cancel}
        </Button>
        <Button
          disabled={action.isPending}
          onClick={() => {
            action.mutate(undefined, { onSuccess: onDone })
          }}
        >
          {confirmLabel}
        </Button>
      </div>
    </>
  )
}
