import type { Database } from '../db/client'

export interface ServiceDeps {
  db: Database
  /** Unix ms. */
  now: () => number
}
