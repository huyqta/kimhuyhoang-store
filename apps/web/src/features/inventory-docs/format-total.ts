import { formatMoney, sumLineAmounts } from '@kimhuyhoang/shared'
import { t } from '../../i18n/vi'

/** R9: tổng tiền hàng để hiển thị; còn dòng chưa hợp lệ thì hiện dấu gạch. */
export function formatTotal(lines: Parameters<typeof sumLineAmounts>[0]): string {
  const total = sumLineAmounts(lines)
  return total === null ? t.documentEditor.unknownAmount : formatMoney(total)
}
