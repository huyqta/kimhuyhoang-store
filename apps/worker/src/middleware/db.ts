import type { MiddlewareHandler } from 'hono'
import type { AppEnv } from '../env'
import { createServiceDeps } from '../services/deps'

export const attachDeps: MiddlewareHandler<AppEnv> = async (c, next) => {
  c.set('deps', createServiceDeps(c.env.DB, c.env.BUCKET))
  await next()
}
