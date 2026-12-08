import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import { AppShell } from '../features/shell/components/AppShell'
import { t } from '../i18n/vi'
import './globals.css'
import { Providers } from './providers'

export const metadata: Metadata = {
  title: t.appName,
  description: t.appDescription,
}

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="vi">
      <body className="min-h-dvh bg-surface text-ink antialiased">
        <Providers>
          <AppShell>{children}</AppShell>
        </Providers>
      </body>
    </html>
  )
}
