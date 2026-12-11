import type { Bindings } from '../env'
import { telegramReportChannel } from '../lib/telegram'
import { createServiceDeps } from '../services/deps'
import { sendDailyReport } from '../services/telegram'

export const dailyReport: ExportedHandlerScheduledHandler<Bindings> = async (controller, env) => {
  const post = telegramReportChannel(env)
  if (post) await sendDailyReport(createServiceDeps(env.DB, env.BUCKET), post, controller.scheduledTime)
}
