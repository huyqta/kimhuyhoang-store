import { t } from '../../../i18n/vi'

/** Chỗ giữ của một màn hình; issue làm màn hình đó thay thế. */
export function UnderConstruction({ title }: Readonly<{ title: string }>) {
  return (
    <>
      <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
      <p className="mt-2 text-ink/70">{t.pages.underConstruction}</p>
    </>
  )
}
