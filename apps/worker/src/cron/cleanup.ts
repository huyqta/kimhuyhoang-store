import type { Bindings } from '../env'
import { cleanupExpiredAuth } from '../services/auth'
import { createServiceDeps } from '../services/deps'
import { cleanupTelegramUpdates } from '../services/telegram'

export const cleanup: ExportedHandlerScheduledHandler<Bindings> = async (_controller, env) => {
  const deps = createServiceDeps(env.DB, env.BUCKET)
  await cleanupExpiredAuth(deps)
  await cleanupTelegramUpdates(deps)
}
