import { t } from '../../i18n/vi'

/** Khung xám giữ chỗ trong lúc tải. */
export function Loading() {
  return (
    <div role="status" className="mx-auto w-full max-w-md space-y-3 p-6 motion-safe:animate-pulse">
      <span className="sr-only">{t.common.loading}</span>
      <div className="h-8 w-1/2 rounded bg-ink/10" />
      <div className="h-4 rounded bg-ink/10" />
      <div className="h-4 w-3/4 rounded bg-ink/10" />
    </div>
  )
}
