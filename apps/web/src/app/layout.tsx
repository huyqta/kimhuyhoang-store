import type { Metadata } from 'next'
import { Be_Vietnam_Pro } from 'next/font/google'
import type { ReactNode } from 'react'
import { AppShell } from '../features/shell/components/AppShell'
import { t } from '../i18n/vi'
import './globals.css'
import { Providers } from './providers'

// Tải lúc build và phục vụ cùng file tĩnh (không gọi Google lúc chạy): ADR 0007.
const font = Be_Vietnam_Pro({
  subsets: ['latin', 'vietnamese'],
  weight: ['400', '500', '600', '700'],
  display: 'swap',
  variable: '--font-be-vietnam',
})

export const metadata: Metadata = {
  title: t.appName,
  description: t.appDescription,
}

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="vi" className={font.variable}>
      <body className="min-h-dvh bg-canvas font-sans text-sm text-ink antialiased">
        <Providers>
          <AppShell>{children}</AppShell>
        </Providers>
      </body>
    </html>
  )
}
