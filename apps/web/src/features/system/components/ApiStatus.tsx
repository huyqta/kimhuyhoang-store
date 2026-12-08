'use client'

import { t } from '../../../i18n/vi'
import { useHealth } from '../queries'

export function ApiStatus() {
  const { data, isPending, isError } = useHealth()

  if (isPending) {
    return (
      <p role="status" className="mt-8 w-fit text-sm motion-safe:animate-pulse">
        {t.apiStatus.loading}
      </p>
    )
  }
  if (isError) {
    return (
      <p role="alert" className="mt-8 w-fit border-l-4 border-accent pl-3 text-sm font-medium">
        {t.apiStatus.error}
      </p>
    )
  }
  return (
    <p role="status" className="mt-8 w-fit text-sm">
      {t.apiStatus.connected(data.version)}
    </p>
  )
}
