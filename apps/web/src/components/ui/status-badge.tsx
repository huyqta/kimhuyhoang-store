import { t } from '../../i18n/vi'
import { Badge } from './badge'

export type DocStatus = keyof typeof t.stockHistory.statuses

// Màu theo bảng trạng thái trong docs/conventions/ui.md §1.
const TONES = { DRAFT: 'info', DONE: 'success', CANCELLED: 'neutral' } as const

/** Trạng thái chứng từ (phiếu kho, hoá đơn): cùng chữ, cùng màu ở mọi nơi. */
export function StatusBadge({ status }: Readonly<{ status: DocStatus }>) {
  return <Badge tone={TONES[status]}>{t.stockHistory.statuses[status]}</Badge>
}
