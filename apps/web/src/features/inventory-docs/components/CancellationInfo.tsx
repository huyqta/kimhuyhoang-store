import { type DocCancellation, formatVnDateTime } from '@kimhuyhoang/shared'
import { t } from '../../../i18n/vi'

/** R5: ai huỷ, lúc nào, vì sao. Phiếu chưa huỷ thì không hiện gì. */
export function CancellationInfo({ cancellation }: Readonly<{ cancellation: DocCancellation }>) {
  if (!cancellation) return null
  return (
    <section aria-label={t.cancelDoc.info} className="rounded-md border border-line p-3 text-sm">
      <p>{`${t.cancelDoc.by}: ${cancellation.cancelledByName}`}</p>
      <p>{`${t.cancelDoc.at}: ${formatVnDateTime(cancellation.cancelledAt)}`}</p>
      <p className="break-words">{`${t.cancelDoc.reason}: ${cancellation.reason}`}</p>
    </section>
  )
}
