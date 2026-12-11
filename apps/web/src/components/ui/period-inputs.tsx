'use client'

import { toVnDateString, vnMonthRange } from '@kimhuyhoang/shared'
import { t } from '../../i18n/vi'
import { DateInput } from './date-input'

export interface Period {
  from: string
  to: string
}

/** Kỳ mặc định của báo cáo: từ đầu tháng đến hôm nay (giờ Việt Nam). */
export function thisMonth(): Period {
  const now = Date.now()
  return { from: vnMonthRange(now).from, to: toVnDateString(now) }
}

/** Hai ô "Từ ngày" – "Đến ngày"; nơi dùng tự xếp chúng vào hàng bộ lọc của mình. */
export function PeriodInputs({
  period,
  onChange,
}: Readonly<{ period: Period; onChange: (period: Period) => void }>) {
  return (
    <>
      <DateInput
        label={t.stockReport.from}
        value={period.from}
        onCommit={(from) => {
          onChange({ ...period, from })
        }}
      />
      <DateInput
        label={t.stockReport.to}
        value={period.to}
        onCommit={(to) => {
          onChange({ ...period, to })
        }}
      />
    </>
  )
}
