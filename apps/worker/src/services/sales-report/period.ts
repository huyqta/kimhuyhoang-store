import { vnDayRange } from '@kimhuyhoang/shared'
import type { SalesReportFilter } from '../../db/queries/sales-report'

/** Kỳ ngày giờ Việt Nam, tính cả hai đầu → khoảng Unix ms. */
export const filterOf = ({
  from,
  to,
  storeId,
}: {
  from: string
  to: string
  storeId?: string | undefined
}): SalesReportFilter => ({ range: { start: vnDayRange(from).start, end: vnDayRange(to).end }, storeId })
