import { ApiStatus } from '../features/system/components/ApiStatus'
import { t } from '../i18n/vi'

export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-3xl flex-col justify-center px-6">
      <h1 className="text-5xl font-bold tracking-tight text-accent">{t.appName}</h1>
      <p className="mt-3 text-lg">{t.appDescription}</p>
      <ApiStatus />
    </main>
  )
}
