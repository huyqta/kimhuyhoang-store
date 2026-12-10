import type { Settings } from '@kimhuyhoang/shared'
import { runBatch } from '../../db/batch'
import { settings } from '../../db/schema/settings'
import { buildAuditLog } from '../audit'
import type { Actor, ServiceDeps } from '../deps'

const ROW_ID = 'app'

/** Chưa lưu lần nào thì chưa cho nợ. */
const DEFAULTS: Settings = { defaultDebtLimit: 0 }

export async function getSettings({ db }: ServiceDeps): Promise<Settings> {
  const row = await db.select({ defaultDebtLimit: settings.defaultDebtLimit }).from(settings).get()
  return row ?? DEFAULTS
}

export async function updateSettings(deps: ServiceDeps, actor: Actor, input: Settings): Promise<Settings> {
  const values = { ...input, updatedAt: deps.now() }
  const entry = { action: 'settings.update', entity: 'settings', entityId: ROW_ID, payload: input }
  await runBatch(deps.db, [
    deps.db
      .insert(settings)
      .values({ id: ROW_ID, ...values })
      .onConflictDoUpdate({ target: settings.id, set: values }),
    buildAuditLog(deps, actor, entry),
  ])
  return input
}
