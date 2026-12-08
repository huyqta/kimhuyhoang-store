import Link from 'next/link'
import { t } from '../i18n/vi'

export default function NotFoundPage() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-3xl flex-col justify-center px-6">
      <h1 className="text-4xl font-bold tracking-tight text-accent">{t.notFound.title}</h1>
      <Link href="/" className="mt-4 w-fit underline underline-offset-4 hover:text-accent">
        {t.notFound.backHome}
      </Link>
    </main>
  )
}
