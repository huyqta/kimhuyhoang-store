import type { Bindings } from '../env'
import { cleanup } from './cleanup'
import { dailyReport } from './daily-report'

/** Chạy đầu mỗi giờ; phải trùng một dòng `triggers.crons` trong wrangler.jsonc. */
const HOURLY = '0 * * * *'

export const scheduled: ExportedHandlerScheduledHandler<Bindings> = async (controller, env, context) => {
  const job = controller.cron === HOURLY ? dailyReport : cleanup
  await job(controller, env, context)
}
