import { formatVnDateTime } from '@kimhuyhoang/shared'
import Link from 'next/link'

interface DocRowProps {
  href: string
  label: string
  docNo: string
  status: string
  summary: string
  createdAt: number
}

/** Một dòng trong danh sách phiếu kho, bấm để mở phiếu. */
export function DocRow({ href, label, docNo, status, summary, createdAt }: Readonly<DocRowProps>) {
  return (
    <li>
      <Link
        href={href}
        aria-label={label}
        className="flex min-h-11 flex-wrap items-baseline gap-x-4 gap-y-1 py-3 hover:bg-ink/5"
      >
        <span className="font-medium">{docNo}</span>
        <span className="text-sm">{status}</span>
        <span className="text-sm text-ink/70">{summary}</span>
        <span className="text-sm text-ink/70">{formatVnDateTime(createdAt)}</span>
      </Link>
    </li>
  )
}
