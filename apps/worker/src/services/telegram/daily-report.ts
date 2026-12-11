import { formatVnDate, vnHour } from '@kimhuyhoang/shared'
import type { ServiceDeps } from '../deps'
import { getSettings } from '../settings'
import { summarizeLowStock } from '../stock-report'
import { lowStockMessage } from './messages'
import { salesReply } from './replies'
import { FAMILY_VIEWER } from './viewer'

const LOW_STOCK_LIMIT = 10

/**
 * Cron gọi mỗi giờ; chỉ gửi khi `scheduledAt` rơi đúng giờ Admin đã đặt. Số liệu tính theo ngày
 * của khoảnh khắc ngay trước giờ đó (kể cả khi cron chạy trễ), nên chọn 00:00 thì báo cáo trọn
 * ngày vừa hết chứ không phải ngày vừa bắt đầu.
 */
export async function sendDailyReport(
  deps: ServiceDeps,
  post: (text: string) => Promise<void>,
  scheduledAt: number,
): Promise<void> {
  const { dailyReportHour } = await getSettings(deps)
  if (vnHour(scheduledAt) !== dailyReportHour) return
  const reportedAt = scheduledAt - 1
  const [sales, lowStock] = await Promise.all([
    salesReply({ ...deps, now: () => reportedAt }),
    summarizeLowStock(deps, FAMILY_VIEWER, LOW_STOCK_LIMIT),
  ])
  await post(`Báo cáo ngày ${formatVnDate(reportedAt)}\n\n${sales}\n\n${lowStockMessage(lowStock)}`)
}
