import type { Settings, UpdateSettingsInput } from '@kimhuyhoang/shared'
import { runBatch } from '../../db/batch'
import { settings } from '../../db/schema/settings'
import { buildAuditLog } from '../audit'
import type { Actor, ServiceDeps } from '../deps'

const ROW_ID = 'app'

/** Chưa lưu lần nào thì chưa cho nợ, và báo cáo cuối ngày gửi lúc 21 giờ. */
const DEFAULTS: Settings = { defaultDebtLimit: 0, dailyReportHour: 21 }

export async function getSettings({ db }: ServiceDeps): Promise<Settings> {
  const { defaultDebtLimit, dailyReportHour } = settings
  const row = await db.select({ defaultDebtLimit, dailyReportHour }).from(settings).get()
  return row ?? DEFAULTS
}

export async function updateSettings(
  deps: ServiceDeps,
  actor: Actor,
  input: UpdateSettingsInput,
): Promise<Settings> {
  const { defaultDebtLimit, dailyReportHour } = input
  const changes = {
    ...(defaultDebtLimit !== undefined && { defaultDebtLimit }),
    ...(dailyReportHour !== undefined && { dailyReportHour }),
    updatedAt: deps.now(),
  }
  const entry = { action: 'settings.update', entity: 'settings', entityId: ROW_ID, payload: input }
  await runBatch(deps.db, [
    deps.db
      .insert(settings)
      .values({ id: ROW_ID, ...DEFAULTS, ...changes })
      .onConflictDoUpdate({ target: settings.id, set: changes }),
    buildAuditLog(deps, actor, entry),
  ])
  return getSettings(deps)
}
