'use client'

import type { Settings } from '@kimhuyhoang/shared'
import type { ReactNode } from 'react'
import { Card } from '../../../components/ui/card'
import { LoadError } from '../../../components/ui/load-error'
import { Loading } from '../../../components/ui/loading'
import { useSettings } from '../queries'

/** Một khối của trang Cài đặt: chờ tải xong mới dựng form với giá trị hiện tại. */
export function SettingsCard({
  title,
  children,
}: Readonly<{ title: string; children: (current: Settings) => ReactNode }>) {
  const { data, error, refetch } = useSettings()
  return (
    <Card title={title} className="max-w-xl">
      {data ? (
        children(data)
      ) : error ? (
        <LoadError error={error} onRetry={() => void refetch()} />
      ) : (
        <Loading />
      )}
    </Card>
  )
}
