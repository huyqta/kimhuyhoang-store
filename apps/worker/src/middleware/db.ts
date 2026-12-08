import type { MiddlewareHandler } from 'hono'
import { createDb } from '../db/client'
import type { AppEnv } from '../env'

export const attachDb: MiddlewareHandler<AppEnv> = async (c, next) => {
  c.set('db', createDb(c.env.DB))
  await next()
}
