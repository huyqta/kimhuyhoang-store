import type { Bindings } from '../env'
import { cleanupExpiredAuth } from '../services/auth'
import { createServiceDeps } from '../services/deps'

export const cleanup: ExportedHandlerScheduledHandler<Bindings> = async (_controller, env) => {
  await cleanupExpiredAuth(createServiceDeps(env.DB, env.BUCKET))
}
