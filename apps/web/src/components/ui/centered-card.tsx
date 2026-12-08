import type { ReactNode } from 'react'

/** Trang một việc (đăng nhập, chọn cửa hàng): một thẻ giữa màn hình. */
export function CenteredCard({ title, children }: Readonly<{ title: string; children: ReactNode }>) {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-sm flex-col justify-center gap-4 px-4 py-8">
      <h1 className="text-3xl font-bold tracking-tight text-accent">{title}</h1>
      {children}
    </main>
  )
}
