import { PageHeader } from '../../../components/layout/page-header'
import { Card } from '../../../components/ui/card'
import { Tabs } from '../../../components/ui/tabs'
import { t } from '../../../i18n/vi'

interface Topic {
  title: string
  points: readonly string[]
  example?: readonly string[]
}

function TopicCard({ title, points, example }: Readonly<Topic>) {
  return (
    <Card title={title} className="max-w-2xl">
      <ul className="flex list-disc flex-col gap-2 pl-5 text-sm text-ink">
        {points.map((point) => (
          <li key={point}>{point}</li>
        ))}
      </ul>
      {example && (
        <div className="flex flex-col gap-1 rounded-md bg-info-soft p-3 text-sm text-ink">
          <p className="font-semibold">{t.guide.example}</p>
          {example.map((line) => (
            <p key={line} className="tabular-nums">
              {line}
            </p>
          ))}
        </div>
      )}
    </Card>
  )
}

const toTab = ({ title, topics }: { title: string; topics: readonly Topic[] }) => ({
  title,
  content: topics.map((topic) => <TopicCard key={topic.title} {...topic} />),
})

/** Trang Hướng dẫn: chỉ hiển thị chữ trong `vi.ts`, không gọi API. */
export function GuideView() {
  const [first, ...rest] = t.guide.sections
  return (
    <>
      <PageHeader
        title={t.guide.title}
        description={t.guide.description}
        parent={{ href: '/settings/', label: t.nav.settings }}
      />
      <Tabs label={t.guide.tabs} tabs={[toTab(first), ...rest.map(toTab)]} />
    </>
  )
}
