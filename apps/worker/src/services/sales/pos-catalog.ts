import type { PosCatalog, PosCatalogQuery } from '@kimhuyhoang/shared'
import { posCatalogQuery } from '../../db/queries/pos-catalog'
import type { Actor, ServiceDeps } from '../deps'
import { workingStore } from '../inventory-docs'
import { sellingWarehouse } from './read'

// Một thao tác ghi lấy giờ trước khi batch commit: mốc trả về lùi lại để lần sau không sót nó.
const SYNC_OVERLAP_MS = 60_000

/** F5: danh mục để màn bán hàng tìm và quét mã ngay trên trình duyệt. */
export async function getPosCatalog(
  deps: ServiceDeps,
  actor: Actor,
  { since }: PosCatalogQuery,
): Promise<PosCatalog> {
  const storeId = workingStore(actor)
  const warehouseId = await sellingWarehouse(deps.db, storeId)
  const syncedAt = deps.now() - SYNC_OVERLAP_MS
  const items = await posCatalogQuery(deps.db, { storeId, warehouseId, since })
  return { warehouseId, syncedAt, items }
}
