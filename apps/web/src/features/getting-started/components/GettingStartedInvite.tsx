'use client'

import { BookOpen, X } from 'lucide-react'
import Link from 'next/link'
import { buttonClass } from '../../../components/ui/button'
import { IconButton } from '../../../components/ui/icon-button'
import { t } from '../../../i18n/vi'
import { useStoredString } from '../../../lib/use-stored-string'

const text = t.gettingStarted.invite

/** Lời mời người mới, hiện tới khi bấm ẩn. Nhớ theo tài khoản vì máy bán hàng thường dùng chung. */
export function GettingStartedInvite({ userId }: Readonly<{ userId: string }>) {
  const [state, setState] = useStoredString(`getting-started-invite:${userId}`, 'show')
  if (state === 'hidden') return null
  return (
    <aside
      aria-label={text.title}
      className="flex flex-wrap items-center gap-3 rounded-lg border border-line bg-info-soft px-4 py-3"
    >
      <BookOpen aria-hidden className="size-5 shrink-0 text-brand" />
      <p className="min-w-0 flex-1 basis-52 text-sm text-ink">
        <span className="font-semibold">{text.title}</span> {text.hint}
      </p>
      <Link href="/getting-started/" className={buttonClass('outline', 'sm')}>
        {text.open}
      </Link>
      <IconButton
        icon={X}
        aria-label={text.dismiss}
        onClick={() => {
          setState('hidden')
        }}
      />
    </aside>
  )
}
