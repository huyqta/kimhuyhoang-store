import type { Invoice } from '@kimhuyhoang/shared'
import { Badge } from '../../../components/ui/badge'
import { t } from '../../../i18n/vi'

export function InvoiceStatusBadge({ status }: Readonly<Pick<Invoice, 'status'>>) {
  // Màu theo bảng trạng thái trong docs/conventions/ui.md §1.
  return <Badge tone={status === 'DONE' ? 'success' : 'neutral'}>{t.salesHistory.statuses[status]}</Badge>
}
