import type { ReactNode } from 'react'
import { t } from '../../i18n/vi'
import { Card } from '../ui/card'
import { cn } from '../ui/cn'

// Bố cục màn hình lập và xem chứng từ (docs/conventions/ui.md §5), theo thứ tự: DocumentHeader,
// DocumentBody, DocumentActionBar.

export function DocumentEditor({ children }: Readonly<{ children: ReactNode }>) {
  // scroll-mb: Tab tới ô cuối màn hình thì cuộn đủ để thanh hành động không che ô đó.
  return (
    <div className="flex max-w-5xl flex-col gap-4 [&_:is(input,select,button)]:scroll-mb-40">{children}</div>
  )
}

export function DocumentHeader({ children }: Readonly<{ children: ReactNode }>) {
  return <Card title={t.documentEditor.header}>{children}</Card>
}

/** Lưới ô nhập của đầu phiếu: một cột trên điện thoại, hai cột từ máy tính bảng. */
export function DocumentFields({ children }: Readonly<{ children: ReactNode }>) {
  return <div className="grid items-start gap-4 sm:grid-cols-2">{children}</div>
}

export interface DocumentFact {
  label: string
  value: ReactNode
}

/** Đầu phiếu đã lưu: chỉ đọc. Mục để trống thì bỏ qua. */
export function DocumentFacts({ facts }: Readonly<{ facts: DocumentFact[] }>) {
  return (
    <dl className="grid gap-x-4 gap-y-3 text-sm sm:grid-cols-2">
      {facts
        .filter(({ value }) => value !== '')
        .map(({ label, value }) => (
          <div key={label} className="flex flex-col items-start gap-0.5">
            <dt className="text-xs text-muted">{label}</dt>
            <dd className="break-words">{value}</dd>
          </div>
        ))}
    </dl>
  )
}

export function DocumentBody({ title, children }: Readonly<{ title: string; children: ReactNode }>) {
  return <Card title={title}>{children}</Card>
}

const CELL = 'md:w-36 md:shrink-0'
const ACTION = 'md:w-11 md:shrink-0'

interface LineGridProps {
  label: string
  /** Tiêu đề các cột số, theo đúng thứ tự `LineCell` / `LineValue` trong mỗi dòng. */
  columns: string[]
  /** Dòng có nút ở cuối (bỏ dòng). */
  hasActions?: boolean
  children: ReactNode
}

/** Lưới dòng hàng: từ máy tính bảng là các cột, trên điện thoại mỗi dòng xếp dọc. */
export function LineGrid({ label, columns, hasActions = false, children }: Readonly<LineGridProps>) {
  return (
    <div>
      {/* Chỉ để nhìn: trình đọc màn hình đã có nhãn riêng trong từng ô. */}
      <div
        aria-hidden
        className="hidden gap-3 border-b border-line pb-2 text-xs font-medium text-muted md:flex"
      >
        <span className="flex-1">{t.documentEditor.product}</span>
        {columns.map((column) => (
          <span key={column} className={cn(CELL, 'text-right')}>
            {column}
          </span>
        ))}
        {hasActions && <span className={ACTION} />}
      </div>
      <ul aria-label={label} className="divide-y divide-line">
        {children}
      </ul>
    </div>
  )
}

interface LineRowProps {
  name: string
  /** Chữ phụ cạnh tên: mã hàng, đơn vị. */
  detail: string
  action?: ReactNode
  /** Các cột của dòng. */
  children: ReactNode
}

export function LineRow({ name, detail, action, children }: Readonly<LineRowProps>) {
  return (
    <li aria-label={name} className="flex flex-col gap-2 py-3 text-sm md:flex-row md:items-start md:gap-3">
      <p className="min-w-0 flex-1 font-medium break-words md:pt-2">
        {name} <span className="font-normal text-muted">{detail}</span>
      </p>
      {children}
      {action && <div className={cn(ACTION, 'self-end md:self-start')}>{action}</div>}
    </li>
  )
}

/** Một cột của dòng chứa ô nhập. */
export function LineCell({ children }: Readonly<{ children: ReactNode }>) {
  return <div className={CELL}>{children}</div>
}

/** Một cột chỉ đọc của dòng; trên điện thoại hiện kèm tên cột. */
export function LineValue({ label, value }: Readonly<{ label: string; value: string }>) {
  return (
    <p className={cn(CELL, 'flex justify-between gap-3 tabular-nums md:justify-end md:pt-2')}>
      <span className="text-muted md:sr-only">{label}</span>
      <span>{value}</span>
    </p>
  )
}

interface DocumentActionBarProps {
  /** Số tổng của phiếu, luôn nhìn thấy khi cuộn danh sách dòng hàng. */
  totals: { label: string; value: string }[]
  /** Lỗi lưu, lưu ý trước khi hoàn thành. */
  notice?: ReactNode
  /** Nút hành động. */
  children?: ReactNode
}

/** Thanh dính đáy màn hình: tổng bên trái, hành động bên phải. */
export function DocumentActionBar({ totals, notice, children }: Readonly<DocumentActionBarProps>) {
  return (
    <div className="sticky bottom-0 z-20 flex flex-col gap-2 rounded-lg border border-line bg-surface p-3 shadow-md sm:px-5">
      {notice}
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
        <dl className="flex flex-wrap gap-x-6 gap-y-1">
          {totals.map(({ label, value }) => (
            <div key={label} className="flex items-baseline gap-2">
              <dt className="text-sm text-muted">{label}</dt>
              <dd className="text-base font-semibold tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
        <div className="ml-auto flex flex-wrap items-center gap-2">{children}</div>
      </div>
    </div>
  )
}
