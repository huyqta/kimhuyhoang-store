import { Construction } from 'lucide-react'
import { PageHeader } from '../../../components/layout/page-header'
import { t } from '../../../i18n/vi'

/** Chỗ giữ của một màn hình; issue làm màn hình đó thay thế. */
export function UnderConstruction({ title }: Readonly<{ title: string }>) {
  return (
    <>
      <PageHeader title={title} />
      <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed border-line-strong bg-surface px-6 py-16 text-center">
        <Construction aria-hidden className="size-8 text-brand-accent" />
        <p className="text-muted">{t.pages.underConstruction}</p>
      </div>
    </>
  )
}
