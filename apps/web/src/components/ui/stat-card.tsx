import { useId } from 'react'

interface StatCardProps {
  label: string
  value: string
  hint?: string
}

/** Một chỉ số tổng quan (docs/conventions/ui.md §5). */
export function StatCard({ label, value, hint }: Readonly<StatCardProps>) {
  const labelId = useId()
  return (
    <section
      aria-labelledby={labelId}
      className="flex w-full flex-col gap-1 rounded-lg border border-line bg-surface p-4 shadow-xs sm:w-fit sm:min-w-72"
    >
      <h2 id={labelId} className="text-xs text-muted">
        {label}
      </h2>
      <p className="text-xl font-semibold text-ink tabular-nums">{value}</p>
      {hint && <p className="text-xs text-muted">{hint}</p>}
    </section>
  )
}
