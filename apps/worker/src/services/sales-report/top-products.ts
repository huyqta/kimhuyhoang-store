import type { TopProducts, TopProductsQuery } from '@kimhuyhoang/shared'
import { topProductsQuery } from '../../db/queries/sales-report'
import { type Actor, requireAdmin, type ServiceDeps } from '../deps'
import { filterOf } from './period'

/** F7: hàng bán chạy trong kỳ. Chỉ Admin (R12). */
export async function listTopProducts(
  deps: ServiceDeps,
  actor: Actor,
  query: TopProductsQuery,
): Promise<TopProducts> {
  requireAdmin(actor)
  return { items: await topProductsQuery(deps.db, filterOf(query)) }
}
