import { t } from '../../i18n/vi'
import { errorMessage } from '../../lib/api/errors'
import { Button } from './button'
import { ErrorAlert } from './error-alert'

export function LoadError({ error, onRetry }: Readonly<{ error: unknown; onRetry: () => void }>) {
  return (
    <div className="flex flex-col items-start gap-3">
      <ErrorAlert message={errorMessage(error)} />
      <Button onClick={onRetry}>{t.common.retry}</Button>
    </div>
  )
}
