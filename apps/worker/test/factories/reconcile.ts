import { env } from 'cloudflare:workers'
import { RECONCILE_CHECKS } from '../../src/db/reconcile'

/** Mọi dòng lệch của cả hai bất biến. */
export async function mismatches() {
  const results = await env.DB.batch(RECONCILE_CHECKS.map((check) => env.DB.prepare(check.sql)))
  return results.flatMap((result) => result.results)
}
