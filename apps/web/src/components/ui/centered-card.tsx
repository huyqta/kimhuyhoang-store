import Image from 'next/image'
import type { ReactNode } from 'react'
import { t } from '../../i18n/vi'

interface CenteredCardProps {
  /** Tiêu đề của thẻ. Bỏ trống thì logo là `<h1>` (tên ứng dụng) – trang đăng nhập, đang khởi động. */
  title?: string
  children: ReactNode
}

const logo = (
  <Image src="/logo.png" alt={t.appName} width={185} height={48} preload className="mx-auto h-12 w-auto" />
)

/** Trang một việc (đăng nhập, chọn cửa hàng): logo và một thẻ giữa màn hình. */
export function CenteredCard({ title, children }: Readonly<CenteredCardProps>) {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-sm flex-col justify-center gap-6 px-4 py-8">
      {title ? logo : <h1>{logo}</h1>}
      <section className="flex flex-col gap-4 rounded-xl border border-line bg-surface p-6 shadow-sm">
        {title && <h1 className="text-xl font-semibold tracking-tight">{title}</h1>}
        {children}
      </section>
    </main>
  )
}
