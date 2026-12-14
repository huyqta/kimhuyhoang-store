'use client'

import { ArrowRight, BookOpen } from 'lucide-react'
import Link from 'next/link'
import { PageHeader } from '../../../components/layout/page-header'
import { buttonClass } from '../../../components/ui/button'
import { Card } from '../../../components/ui/card'
import { Loading } from '../../../components/ui/loading'
import { t } from '../../../i18n/vi'
import { useCurrentUser } from '../../auth/queries'
import { phasesFor } from '../steps'

const text = t.gettingStarted

type Step = ReturnType<typeof phasesFor>[number]['steps'][number]

function StepItem({ step: { id, link, number } }: Readonly<{ step: Step }>) {
  const { title, points } = text.steps[id]
  return (
    <li className="flex gap-3">
      <span
        aria-hidden
        className="flex size-7 shrink-0 items-center justify-center rounded-full bg-brand text-sm font-semibold text-on-brand tabular-nums"
      >
        {number}
      </span>
      <div className="flex min-w-0 flex-col items-start gap-2">
        <h3 className="pt-1 text-sm font-semibold text-ink">{title}</h3>
        <ul className="flex list-disc flex-col gap-1 pl-5 text-sm text-ink">
          {points.map((point) => (
            <li key={point}>{point}</li>
          ))}
        </ul>
        {link && (
          <Link href={link.href} className={buttonClass('outline', 'sm')}>
            {text.open(link.label)}
            <ArrowRight aria-hidden className="size-4" />
          </Link>
        )}
      </div>
    </li>
  )
}

/** Trang cho người mới: các bước từ lúc đăng nhập, theo vai trò. Không gọi API ngoài người đang đăng nhập. */
export function GettingStartedView() {
  const role = useCurrentUser().data?.role
  if (!role) return <Loading />
  const isAdmin = role === 'ADMIN'
  return (
    <>
      <PageHeader
        title={text.title}
        description={isAdmin ? text.adminDescription : text.userDescription}
        actions={
          isAdmin && (
            <Link href="/settings/guide/" className={buttonClass('outline')}>
              <BookOpen aria-hidden className="size-4" />
              {text.howItWorks}
            </Link>
          )
        }
      />
      {phasesFor(role).map(({ title, steps }) => (
        <Card key={title} title={title} className="max-w-2xl">
          <ol className="flex flex-col gap-6">
            {steps.map((step) => (
              <StepItem key={step.id} step={step} />
            ))}
          </ol>
        </Card>
      ))}
    </>
  )
}
